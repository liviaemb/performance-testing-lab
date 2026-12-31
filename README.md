# Performance Testing Lab

Can a fast API still fail its users? This experiment measures latency and availability together. A local Node.js trip service simulates four workers. Each lookup holds a slot for 50 ms. Additional requests receive HTTP 503 immediately.

## Reproduce

Install Node.js 24, [k6 1.3.0](https://grafana.com/docs/k6/latest/set-up/install-k6/), Bash and curl. Leave port 8787 free.

```bash
bash run.sh smoke
bash run.sh spike
```

The runner starts and stops the loopback service. Open reports/spike.html for the timeline or inspect reports/spike.json for aggregate metrics. Each run replaces the previous reports for that profile.

| Profile | Virtual users | Duration | Question |
| --- | --- | --- | --- |
| smoke | 1 | 10 s | Does the endpoint return the right trip? |
| load | 1 → 4 → 1 | 45 s | Can it sustain four users? |
| stress | 1 → 4 → 12 → 24 → 1 | 60 s | When do errors appear? |
| spike | 1 → 2 → 24 → 2 | 37 s | How does it handle a sudden burst? |
| soak | 3 | 30 min | Does latency drift over time? |

Each user requests GET /trips/42, validates the ID and destination, then waits 200 ms. This closed workload slows down when responses take longer. It does not guarantee a fixed arrival rate.

## Results from one local run

| Profile | Requests | Requests/s | Failed | HTTP 200 p95 |
| --- | ---: | ---: | ---: | ---: |
| Smoke | 40 | 3.92 | 0 | 59.40 ms |
| Spike | 1,280 | 34.38 | 441 (34.45%) | 63.46 ms |

The spike passed the latency target of 150 ms but breached both the error budget (under 1%) and the correct-trip requirement (over 99%). k6 returned exit code 99 as expected. Fast rejections can skew overall latency, so the latency gate uses only HTTP 200 responses.

Four 50 ms slots imply an ideal ceiling of 80 lookups/s. At 24 users with 200 ms pacing and 50 ms service, demand could reach 96/s. The table averages the entire run, including the quiet periods. Inspect the peak separately in the dashboard. A follow-up experiment could double the slots and compare failures and p95 across repeated runs on the same machine. These synthetic measurements describe only this local fixture.

## Automation

GitHub Actions runs smoke on pull requests and pushes to master. Select a profile manually for longer experiments. Stress and spike can intentionally fail the same thresholds. Reports are retained for 14 days even when a gate fails.
