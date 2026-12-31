# Performance Testing Lab

Does a pizza recommendation stay fast **and** respect the customer's dietary preference under load? This lab runs [Grafana QuickPizza](https://github.com/grafana/quickpizza) in Docker and measures the API with k6. Traffic stays on loopback. The public demo receives no requests.

## Run locally

Install Docker Engine or Docker Desktop, [k6 1.3.0](https://grafana.com/docs/k6/latest/set-up/install-k6/), Bash and curl 7.71+. Start Docker and leave port 3333 free.

```bash
bash run.sh smoke
bash run.sh load
bash run.sh spike
bash run.sh stress
bash run.sh soak
```

Run one profile at a time. The script starts a fresh container from the image digest pinned in [run.sh](run.sh), waits for GET /ready and removes the container on exit. Open reports/pizza-load.html to inspect the timeline or use reports/pizza-load.json for aggregate metrics. Repeating a profile replaces its reports.

## What counts as success?

Each virtual user sends POST /api/pizza with `{"mustBeVegetarian":true}` and QuickPizza's documented demo token, then waits 200 ms. The [check](pizza.js) requires HTTP 200, a pizza name and a nonempty list of ingredients each explicitly marked vegetarian. Invalid JSON fails the check.

| Metric | Lab target | Why |
| --- | --- | --- |
| HTTP failures | < 1% | Detect timeouts and rejected requests |
| Valid recommendations | > 99% | Detect incorrect results even on HTTP 200 |
| HTTP 200 p95 | < 500 ms | Measure successful response latency separately |

These are experimental budgets. Calibrate them against user expectations and repeated baselines before using them for release decisions. The closed workload slows as requests take longer, so throughput must be read alongside latency.

| Profile | Virtual users | Duration | Question |
| --- | --- | --- | --- |
| smoke | 1 | 10 s | Does the endpoint return the right trip? |
| load | 1 → 4 → 1 | 45 s | Can it sustain four users? |
| stress | 1 → 4 → 12 → 24 → 1 | 60 s | When do errors appear? |
| spike | 1 → 2 → 24 → 2 | 37 s | How does it handle a sudden burst? |
| soak | 3 | 30 min | Does latency drift over time? |

## QuickPizza measurements

One local run per profile with k6 1.3.0 and the service sharing a host. A separate mock smoke test overlapped part of smoke, and a single diagnostic request was made during load. These figures are exploratory. See the separate endurance comparison below.

| Profile | Requests | Requests/s | HTTP failures | Valid recommendations | HTTP 200 p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| smoke | 33 | 3.18 | 0.00% | 100.00% | 216.98 ms |
| load | 501 | 11.07 | 0.00% | 100.00% | 198.20 ms |
| spike | 888 | 23.84 | 0.00% | 100.00% | 367.43 ms |
| stress | 1706 | 28.31 | 0.00% | 100.00% | 356.95 ms |

Spike p95 rose from 198.20 ms under steady load to 367.43 ms across the burst profile. Both stayed within budget. No tested profile established a breaking point. Compare the peak and recovery windows in the HTML timeline before drawing conclusions about recovery time.

## GitHub Actions

Pull requests and pushes to master or feature/k6-lab run QuickPizza smoke. Once the workflow is on the default branch, select **QuickPizza performance → Run workflow** for other profiles. Reports are uploaded even on threshold failure and retained for 14 days.

## Separate experiment · Trip API

With Node.js 24 and port 8787 free, run `bash run.sh smoke trips` or `bash run.sh spike trips`. Reports use the trips- prefix. This synthetic fixture illustrates how latency alone can hide overload. Its results are independent of QuickPizza.

Can a fast API still fail its users? This experiment measures latency and availability together. A local Node.js trip service simulates four workers. Each lookup holds a slot for 50 ms. Additional requests receive HTTP 503 immediately.

Each user requests GET /trips/42, validates the ID and destination, then waits 200 ms. This closed workload slows down when responses take longer. It does not guarantee a fixed arrival rate.

## Results from one local run

| Profile | Requests | Requests/s | Failed | HTTP 200 p95 |
| --- | ---: | ---: | ---: | ---: |
| Smoke | 40 | 3.92 | 0 | 59.40 ms |
| Spike | 1,280 | 34.38 | 441 (34.45%) | 63.46 ms |

The spike passed the latency target of 150 ms but breached both the error budget (under 1%) and the correct-trip requirement (over 99%). k6 returned exit code 99 as expected. Fast rejections can skew overall latency, so the latency gate uses only HTTP 200 responses.

Four 50 ms slots imply an ideal ceiling of 80 lookups/s. At 24 users with 200 ms pacing and 50 ms service, demand could reach 96/s. The table averages the entire run, including the quiet periods. Inspect the peak separately in the dashboard. A follow-up experiment could double the slots and compare failures and p95 across repeated runs on the same machine. These synthetic measurements describe only this local fixture.

## Find a repeatable threshold breach

Run `bash capacity.sh` on an otherwise idle host. Each step starts a new container and holds a fixed number of virtual users for 30 seconds. The ladder is 4, 8, 16, 24, 32, 48, 64, 96 and 128. Two matching outcomes decide a step, with a third trial if needed. Exit 99 marks two threshold breaches at one step. Other nonzero exits indicate a setup or execution problem. Reports include the user count and trial number.

This experiment estimates where a lab budget is missed on this host. Virtual users include think time. A threshold breach alone cannot identify a server bottleneck or establish production capacity.

### Sustained load versus a brief spike

| Fixed users | Trial 1 p95 | Trial 2 p95 | HTTP errors |
| ---: | ---: | ---: | ---: |
| 4 | 491.79 ms | 222.80 ms | 0 |
| 8 | 262.19 ms | 228.80 ms | 0 |
| 16 | 391.32 ms | 432.69 ms | 0 |
| 24 | 624.28 ms | 675.73 ms | 0 |

Both 16-user trials passed. At 24 users, both exceeded 500 ms even though every request succeeded. The short spike spent only ten seconds at 24 and its overall p95 included quieter periods. The first repeated breach was at 24 among the tested steps. To narrow the interval, repeat with 18, 20 and 22 users and track CPU throttling on separate generator and application hosts.

### Endurance and host contention

Three virtual users ran for 30 minutes twice. The first run shared the host with a portfolio build and browser tests. For the second, those tasks had finished. Each run used a fresh container.

| Host workload | Requests | HTTP failures | Successful p95 | Valid recommendations |
| --- | ---: | ---: | ---: | ---: |
| Shared | 10,102 | 19 | 894.84 ms | 10,083 |
| Without build or browser tests | 17,156 | 0 | 201.03 ms | 17,156 |

During the second run, successful p95 was 197, 182, 208, 194, 220 and 203 ms across consecutive five-minute windows (nearest rank). There was no sustained upward trend. The difference between runs is consistent with resource contention. Two runs cannot establish causality or rule out memory leaks.

[Verified smoke workflow](https://github.com/liviaemb/performance-testing-lab/actions/runs/52978212312)
