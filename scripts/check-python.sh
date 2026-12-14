#!/bin/sh
# Only run suites that can be reproduced without private prompts, models or credentials.
set -eu
cd "$(dirname "$0")/.."
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1

python3 -B research/replay.py --check
python3 -B -m unittest research.screen.test_ceilings research.screen.test_future research.screen.test_future_weights \
  research.screen.test_historical_rival research.screen.test_stability

cd benchmark
python3 -B -m unittest test_home_gpqa test_charge_runner test_reasoning_stream test_system_sample \
  test_bench_contract test_bench_runner test_bench_row_material \
  test_transfer_pilot test_short_coupling test_short_extension test_ultima_diagnostics
