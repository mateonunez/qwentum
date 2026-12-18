#!/bin/sh
# Only run suites that can be reproduced without private prompts, models or credentials.
set -eu
cd "$(dirname "$0")/.."
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1

python3 -B -m unittest research.screen.test_fresh_pool
python3 -B research/replay.py --check
python3 -B -m unittest research.screen.test_ceilings research.screen.test_future research.screen.test_future_weights \
  research.screen.test_historical_rival research.screen.test_stability \
  research.screen.test_interference_memory research.screen.test_interference_controls \
  research.screen.test_interference_readout research.screen.test_interference_study research.screen.test_ud_draw_audit \
  research.screen.test_convergence research.screen.test_native_receipts research.screen.test_first_divergence \
  research.screen.test_repair_direction research.screen.test_prefix_studies

cd benchmark
python3 -B -m unittest test_home_gpqa test_gpqa_semantics test_first_passage test_charge_runner test_reasoning_stream test_system_sample \
  test_ud_series test_ud_clocks test_ud_clock_recheck test_ud_campaign test_ud_live_tasks test_ud_budget test_ud_future test_ud_divergence test_ud_divergence_long test_ud_round test_ud_group test_ud_official_context test_ud_development test_ud_transfer test_ud_choice test_ud_selectors \
  test_bench_contract test_bench_metal test_bench_runner test_bench_row_material \
  test_transfer_pilot test_short_coupling test_short_extension test_ultima_diagnostics
