"""Read-only Darwin telemetry for Ultima. Only bindings and the host port are reused."""

import ctypes as c
from contextlib import contextmanager


class SwapUsage(c.Structure):
    # sys/sysctl.h, struct xsw_usage
    _fields_ = [
        ("total", c.c_uint64),
        ("available", c.c_uint64),
        ("used", c.c_uint64),
        ("page_size", c.c_uint32),
        ("encrypted", c.c_uint32),
    ]


class VMStats(c.Structure):
    # mach/vm_statistics.h through HOST_VM_INFO64_REV1_COUNT. Request only this prefix.
    _fields_ = [
        ("free_active_inactive", c.c_uint32 * 3),
        ("wire_count", c.c_uint32),
        ("zero_fill_through_purges", c.c_uint64 * 9),
        ("purgeable_speculative", c.c_uint32 * 2),
        ("decompressions_through_swapouts", c.c_uint64 * 4),
        ("compressor_page_count", c.c_uint32),
        ("throttled_count", c.c_uint32),
        ("external_page_count", c.c_uint32),
        ("internal_page_count", c.c_uint32),
        ("total_uncompressed_pages_in_compressor", c.c_uint64),
    ]


def _bind(lib, name, result, *args):
    func = getattr(lib, name)
    func.restype, func.argtypes = result, args
    return func


lib = c.CDLL(None)
cf = c.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
io = c.CDLL("/System/Library/Frameworks/IOKit.framework/IOKit")
ptr, port, index = c.c_void_p, c.c_uint32, c.c_long
sysctl = _bind(lib, "sysctlbyname", c.c_int, c.c_char_p, ptr, c.POINTER(c.c_size_t), ptr, c.c_size_t)
host = _bind(lib, "mach_host_self", port)()
# VM counters use kernel pages. A translated x86_64 process can see 4 KiB user
# pages while the Apple Silicon kernel and vm_stat both count 16 KiB pages.
kernel_page_size = c.c_size_t.in_dll(lib, "vm_kernel_page_size").value
statistics = _bind(lib, "host_statistics64", c.c_int, port, c.c_int, ptr, c.POINTER(c.c_uint32))
release = _bind(cf, "CFRelease", None, ptr)
string = _bind(cf, "CFStringCreateWithCString", ptr, ptr, c.c_char_p, c.c_uint32)
type_id = _bind(cf, "CFGetTypeID", c.c_ulong, ptr)
dict_type = _bind(cf, "CFDictionaryGetTypeID", c.c_ulong)()
number_type = _bind(cf, "CFNumberGetTypeID", c.c_ulong)()
boolean_type = _bind(cf, "CFBooleanGetTypeID", c.c_ulong)()
lookup = _bind(cf, "CFDictionaryGetValue", ptr, ptr, ptr)
number = _bind(cf, "CFNumberGetValue", c.c_bool, ptr, index, ptr)
boolean = _bind(cf, "CFBooleanGetValue", c.c_bool, ptr)
count = _bind(cf, "CFArrayGetCount", index, ptr)
element = _bind(cf, "CFArrayGetValueAtIndex", ptr, ptr, index)
matching = _bind(io, "IOServiceMatching", ptr, c.c_char_p)
service = _bind(io, "IOServiceGetMatchingService", port, port, ptr)
property_copy = _bind(io, "IORegistryEntryCreateCFProperty", ptr, port, ptr, ptr, c.c_uint32)
release_service = _bind(io, "IOObjectRelease", c.c_int, port)
power_info = _bind(io, "IOPSCopyPowerSourcesInfo", ptr)
power_list = _bind(io, "IOPSCopyPowerSourcesList", ptr, ptr)
description = _bind(io, "IOPSGetPowerSourceDescription", ptr, ptr, ptr)


def _kernel(name, value):
    size = c.c_size_t(c.sizeof(value))
    if sysctl(name, c.byref(value), c.byref(size), None, 0) or size.value != c.sizeof(value):
        raise OSError(name)
    return value


def _ram_mib():
    stats = VMStats()
    words = c.c_uint32(c.sizeof(stats) // 4)
    # HOST_VM_INFO64 is measured in 32-bit words even on arm64.
    if statistics(host, 4, c.byref(stats), c.byref(words)) or words.value * 4 != c.sizeof(stats):
        raise OSError("host_statistics64")
    pages = stats.internal_page_count + stats.wire_count + stats.compressor_page_count
    return round(pages * kernel_page_size / 2**20)


@contextmanager
def _owned(ref):
    """Release every Create/Copy result, including on early return."""
    if not ref:
        raise OSError("No CoreFoundation object")
    try:
        yield ref
    finally:
        release(ref)


def _key(name):
    return _owned(string(None, name, 0x08000100))  # kCFStringEncodingUTF8


def _value(dictionary, name):
    if not dictionary or type_id(dictionary) != dict_type:
        return None
    with _key(name) as key:
        value = lookup(dictionary, key)
    if value and type_id(value) == boolean_type:
        return boolean(value)
    result = c.c_int64()
    if value and type_id(value) == number_type and number(value, 4, c.byref(result)):  # SInt64
        return result.value
    return None


def _gpu():
    match = matching(b"IOAccelerator")
    device = service(0, match) if match else None  # The matching call consumes its dictionary.
    if not device:
        return None
    try:
        with _key(b"PerformanceStatistics") as key, _owned(property_copy(device, key, None, 0)) as info:
            return _value(info, b"Device Utilization %")
    finally:
        release_service(device)


def _battery():
    with _owned(power_info()) as info, _owned(power_list(info)) as sources:
        for i in range(count(sources)):
            data = description(info, element(sources, i))
            current = _value(data, b"Current Capacity")
            maximum = _value(data, b"Max Capacity")
            if current is not None and maximum and _value(data, b"Is Present") is not False:
                return round(100 * current / maximum), _value(data, b"Is Charging")
    return None, None


def _read(probe):
    try:
        return probe()
    except OSError:
        # A missing device or unsupported kernel layout only affects its own reading.
        return None


def read_metrics():
    return {
        "pressureLevel": _read(lambda: _kernel(b"kern.memorystatus_vm_pressure_level", c.c_int()).value),
        "swapMiB": _read(lambda: round(_kernel(b"vm.swapusage", SwapUsage()).used / 2**20)),
        "ramMiB": _read(_ram_mib),
        "devicePct": _read(_gpu),
        "battery": _read(_battery),
    }
