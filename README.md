# Performance Testing Lab

[![QuickPizza smoke test](https://github.com/liviaemb/performance-testing-lab/actions/workflows/performance.yml/badge.svg?branch=feature%2Fk6-lab)](https://github.com/liviaemb/performance-testing-lab/actions/runs/52988131605)

[All 14 local results](docs/results.csv) · [k6 checks](pizza.js) · [Workload profiles](profiles.js) · [Run locally](#run-locally)

**How long can QuickPizza keep up with 24 virtual users?** A brief spike passed. When I held that load for 30 seconds, the 95th percentile exceeded 500 ms twice, even though every request succeeded.

## Five workload profiles

![Smoke, load, spike, stress and soak passed with p95 values of 217, 198, 367, 357 and 201 ms respectively.](docs/images/profiles.png)

Across these five runs, [Grafana QuickPizza](https://github.com/grafana/quickpizza) returned **20,284 valid vegetarian recommendations**. The soak row shows the repeat run after the build and browser tests finished. The first run appears below.

I sent `POST /api/pizza` with `{"mustBeVegetarian":true}`. Each virtual user waited 200 ms between requests. For a recommendation to count, the response needed HTTP 200, a pizza name and at least one ingredient. Every ingredient had to be marked vegetarian.

| Quality target | Passing threshold |
| --- | ---: |
| Valid recommendations | Above 99% |
| HTTP failures | Below 1% |
| Successful response time, p95 | Below 500 ms |

The script also fails if no requests run. Measuring latency for HTTP 200 responses keeps fast errors from lowering the reported p95.

## Where latency crossed the target

![Both 16-user trials passed at 391 and 433 ms. Both 24-user trials failed at 624 and 676 ms.](docs/images/capacity.png)

The spike held 24 users for **10 seconds**. Its 367 ms p95 covered the entire 37-second run, including quieter periods. The fixed-load trials held 24 users for **30 seconds** each. They recorded 624 and 676 ms.

**16 users** was the highest tested level that passed twice. **24 users** was the first to miss the target twice. To narrow that range, I would test 18, 20 and 22 users and monitor CPU throttling on separate hosts for k6 and the API.

<details>
<summary>View the k6 dashboard for the second 24-user trial</summary>

![Original k6 report showing request rate and latency over the second 24-user trial.](docs/images/pizza-capacity-24-2.png)

</details>

## Why I repeated the 30-minute test

Both runs used three virtual users and a fresh Docker container. During the first run, the host also compiled a portfolio site and ran browser tests.

| Host workload | Requests | HTTP failures | p95 | Result |
| --- | ---: | ---: | ---: | --- |
| Build and browser tests running | 10,102 | 19 | 895 ms | Failed |
| After those tasks finished | 17,156 | 0 | 201 ms | Passed |

The second run started at 197 ms p95 and ended at 203 ms p95, measured in five-minute windows. The difference between runs is consistent with competition for host resources. These two measurements alone cannot establish the cause.

![Original k6 dashboard for the 30-minute repeat run with three users, 17,156 requests and no HTTP failures.](docs/images/pizza-soak.png)

## Run locally

Install Docker, [k6 1.3.0](https://grafana.com/docs/k6/latest/set-up/install-k6/), Bash and curl 7.71+. Start Docker and leave port 3333 free. The runner starts a pinned QuickPizza image on loopback and removes it on exit.

```bash
bash run.sh smoke    # 1 user, 10 seconds
bash run.sh load     # ramp to 4 users
bash run.sh spike    # jump from 2 to 24 users
bash run.sh stress   # gradually reach 24 users
bash run.sh soak     # 3 users, 30 minutes
bash capacity.sh     # repeated fixed-load trials
```

Open `reports/pizza-load.html` for the dashboard or `reports/pizza-load.json` for metrics. Save a copy before repeating a profile. The [capacity runner](capacity.sh) keeps each trial separately and stops with exit code 99 after two threshold breaches at the same level. If two trials disagree, it runs a third.

[GitHub Actions](.github/workflows/performance.yml) runs smoke on pull requests and pushes to master or feature/k6-lab. HTML and JSON artifacts expire after 14 days. The [CSV](docs/results.csv) preserves the local measurements behind the charts.

<details>
<summary>Optional experiment with a four-worker Node.js service</summary>

With Node.js 24 and port 8787 free, run `bash run.sh smoke trips` and `bash run.sh spike trips`. The [trip API](api.mjs) holds each worker for 50 ms and immediately returns HTTP 503 when all four are busy. In the original spike run, 441 of 1,280 requests failed while successful p95 stayed at 63 ms. This illustrates why latency and availability need separate checks.

</details>
