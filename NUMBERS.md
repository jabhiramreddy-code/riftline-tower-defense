# Riftline performance results

At **5,000 enemies, 100 towers, and 1,000 projectiles**, the current build’s repeat sample met both frame targets, with **99.4%** of frames at 45 FPS or faster and **0.0%** above 33 ms. The first sample missed both targets. Both runs are recorded below.

## Latest build comparison

The first three samples were captured consecutively. The rechecks used the same load after the combination and desktop layout updates.

| Implementation | Frames | Avg. FPS | At 45 FPS or faster | Above 33 ms | p95 frame | Simulation / frame | Canvas / frame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 431 | 53.8 | 86.3% | 0.9% | 25.1 ms | 2.74 ms | 10.47 ms |
| Cached sprites and culling | 575 | 71.9 | 97.4% | 0.5% | 20.8 ms | 2.05 ms | 4.32 ms |
| Spatial grid added | 829 | 103.5 | 100.0% | 0.0% | 12.6 ms | 0.30 ms | 3.49 ms |
| Across-board combination recheck | 878 | 109.6 | 100.0% | 0.0% | 12.5 ms | 0.27 ms | 3.43 ms |
| Compact layout recheck | 358 | 44.8 | 67.0% | 16.5% | 41.4 ms | 1.66 ms | 7.51 ms |
| Compact layout repeat | 720 | 90.0 | 99.4% | 0.0% | 16.8 ms | 0.45 ms | 4.07 ms |

## Tower-combination build comparison

| Implementation | Frames | Avg. FPS | At 45 FPS or faster | Above 33 ms | p95 frame | Simulation / frame | Canvas / frame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 331 | 41.3 | 31.4% | 3.6% | 29.4 ms | 4.41 ms | 13.95 ms |
| Cached sprites and culling | 474 | 59.3 | 96.8% | 0.0% | 21.0 ms | 3.16 ms | 5.84 ms |
| Spatial grid added | 549 | 68.7 | 99.6% | 0.0% | 16.9 ms | 0.71 ms | 5.86 ms |

## Earlier samples at the required load

| Implementation | Enemies | Towers | Projectiles | Frames | Avg. FPS | At 45 FPS or faster | Above 33 ms | p95 frame | Simulation / frame | Canvas / frame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 5,000 | 100 | 1,000 | 536 | 67.0 | 99.6% | 0.0% | 16.8 ms | 1.96 ms | 8.79 ms |
| Cached sprites and culling | 5,000 | 100 | 1,000 | 773 | 96.6 | 100.0% | 0.0% | 12.6 ms | 1.29 ms | 3.47 ms |
| Spatial grid added | 5,000 | 100 | 1,000 | 851 | 106.4 | 100.0% | 0.0% | 12.6 ms | 0.31 ms | 3.46 ms |
| Final build repeat | 5,000 | 100 | 1,000 | 529 | 66.1 | 99.6% | 0.0% | 20.8 ms | 0.86 ms | 6.12 ms |
| First-run guide update | 5,000 | 100 | 1,000 | 497 | 62.1 | 99.6% | 0.0% | 20.9 ms | 0.92 ms | 6.36 ms |
| Responsive interface update | 5,000 | 100 | 1,000 | 593 | 74.1 | 100.0% | 0.0% | 16.8 ms | 0.62 ms | 5.35 ms |
| Submission recheck | 5,000 | 100 | 1,000 | 666 | 83.2 | 100.0% | 0.0% | 16.7 ms | 0.48 ms | 4.88 ms |

In the latest consecutive samples, caching and culling reduced average Canvas call time by **58.8%**. Adding the grid reduced average simulation time per rendered frame by **85.3%** from the sprite-cache stage. Simulation time per rendered frame includes all fixed steps needed for that frame, so it also reflects differences in how many steps fit between renders.

## Tested breakpoints and repeatability

All rows use 100 towers and 1,000 simultaneous projectiles. A row passes when at least 95% of intervals are 22.22 ms or faster and fewer than 5% exceed 33 ms.

| Implementation | Enemies | Avg. FPS | At 45 FPS or faster | Above 33 ms | p95 frame | Targets |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Baseline | 500 | 207.5 | 100.0% | 0.0% | 8.4 ms | Met |
| Baseline | 2,500 | 126.6 | 100.0% | 0.0% | 12.4 ms | Met |
| Baseline | 7,500 | 22.2 | 10.7% | 66.9% | 66.6 ms | Missed |
| Cached sprites and culling | 7,500 | 26.8 | 0.0% | 89.8% | 49.9 ms | Missed |
| Final build | 7,500 | 76.2 | 100.0% | 0.0% | 16.7 ms | Met |
| Final build repeat | 7,500 | 37.2 | 6.1% | 9.8% | 33.3 ms | Missed |
| Baseline | 10,000 | 26.0 | 0.0% | 74.4% | 87.5 ms | Missed |
| Cached sprites and culling | 10,000 | 27.9 | 35.9% | 34.5% | 75.1 ms | Missed |
| Final build | 10,000 | 29.9 | 20.1% | 69.9% | 49.9 ms | Missed |
| Final build repeat | 10,000 | 36.2 | 26.9% | 35.9% | 37.5 ms | Missed |
| Final build | 20,000 | 15.3 | 0.0% | 100.0% | 75.0 ms | Missed |

The baseline met the targets at 5,000 in one run, missed them at the same load in two later runs, and missed them at 7,500. The final configuration passed nine of ten samples at 5,000 and one at 7,500. Frame timing varied between runs at the same load. At 7,500, caching and culling reduced Canvas time from 23.15 to 9.62 ms per frame in consecutive samples. The grid then reduced simulation time from 13.65 to 2.47 ms per frame.

## How it was measured

- **Environment** Windows, AMD Ryzen AI 9 365 with Radeon 880M, headless Chrome 158.0.8127.108, 1440 × 900 viewport, DPR 1, local production build, no artificial CPU throttling. Headless animation callbacks can exceed the rate of a physical display.
- **Procedure** The lab initialized each mode with the same seed and exact entity counts, ran a 1.5-second warm-up, and sampled the following eight seconds at 1× speed. Browser automation drove the actual lab controls. Separate interaction checks exercised pause, reset, and switching back to the campaign at the required load.
- **Metrics** FPS is sample count divided by elapsed animation-frame time. Frame thresholds and p95 use the intervals between `requestAnimationFrame` callbacks. Canvas and simulation measure CPU time around the respective calls with `performance.now()`. GPU execution is included indirectly in frame pacing.

## Campaign memory

An accelerated 50-wave run used the production game engine and Canvas renderer in Chrome, with a render every 15 simulation steps. Chrome DevTools Protocol collected garbage before each checkpoint and reported retained JavaScript heap. The rebalanced campaign ended in victory with 17 reactor health and 349,513 score. These values cover the game engine and renderer in the isolated run and exclude GPU backing stores and whole-process memory.

| Wave cleared | 1 | 10 | 25 | 40 | 49 | 50 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Retained JavaScript heap (KiB) | 994.2 | 1,120.5 | 1,163.2 | 1,184.8 | 1,201.0 | 1,189.6 |

The retained game heap grew by about 195 KiB across the run as the pools and renderer warmed up, with about 26 KiB of net growth after wave 25. [Chrome DevTools memory guidance](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots/)
