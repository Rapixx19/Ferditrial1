# VECTERAI Monitoring Stack

Prometheus + Grafana monitoring for the VECTERAI platform.

## Quick Start

```bash
# Start monitoring stack
npm run monitoring:up

# Stop monitoring stack
npm run monitoring:down
```

## Access Points

| Service | URL | Default Credentials |
|---------|-----|---------------------|
| Grafana | http://localhost:3001 | admin / admin |
| Prometheus | http://localhost:9090 | N/A |
| Alertmanager | http://localhost:9093 | N/A |

## Architecture

```
┌─────────────────┐    ┌─────────────────┐
│  API Gateway    │    │ Context Service │
│  :3000/metrics  │    │  :3001/metrics  │
└────────┬────────┘    └────────┬────────┘
         │                      │
         └──────────┬───────────┘
                    ▼
            ┌───────────────┐
            │  Prometheus   │
            │    :9090      │
            └───────┬───────┘
                    │
         ┌──────────┼──────────┐
         ▼          ▼          ▼
   ┌──────────┐ ┌──────────┐ ┌──────────────┐
   │ Grafana  │ │  Alerts  │ │ Alertmanager │
   │  :3001   │ │  Rules   │ │    :9093     │
   └──────────┘ └──────────┘ └──────────────┘
```

## Dashboards

### VECTERAI Overview
- Request rate and error rate
- Response time percentiles (p50, p95, p99)
- Active connections
- HTTP status code distribution
- Node.js memory usage
- Business metrics (calls, appointments, messages, leads)

### VECTERAI API Performance
- Response time by route
- Request rate by route
- Database query duration
- Error analysis by route
- CPU and memory usage
- Event loop lag

## Alert Rules

### API Alerts
| Alert | Condition | Severity |
|-------|-----------|----------|
| HighErrorRate | 5xx > 1% for 5min | Critical |
| SlowResponseTime | p95 > 2s for 5min | Warning |
| APIDown | Health check fails for 1min | Critical |
| HighRequestRate | > 1000 req/s for 2min | Warning |

### Business Alerts
| Alert | Condition | Severity |
|-------|-----------|----------|
| HighCallVolume | > 100 calls/min for 10min | Info |
| FailedCallsSpike | > 10% failed calls for 5min | Warning |

### Infrastructure Alerts
| Alert | Condition | Severity |
|-------|-----------|----------|
| HighMemoryUsage | Heap > 90% for 5min | Critical |
| HighCPUUsage | CPU > 80% for 10min | Warning |
| HighActiveConnections | > 500 connections for 5min | Warning |

## Configuration

### Environment Variables

Create a `.env` file in this directory:

```env
# Grafana
GRAFANA_USER=admin
GRAFANA_PASSWORD=your-secure-password
GRAFANA_ROOT_URL=http://localhost:3001

# Alertmanager (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
ALERT_EMAIL=team@vecterai.com
```

### Adding Custom Dashboards

1. Create JSON dashboard in `grafana/dashboards/`
2. Dashboard will be auto-loaded on Grafana restart

### Configuring Alertmanager

Edit `alertmanager/alertmanager.yml` to configure:
- Email notifications
- Slack webhooks
- PagerDuty integration
- Custom routing rules

## Enabling Alerting

By default, Alertmanager runs with the `alerting` profile. To enable:

```bash
# Start with alerting enabled
docker compose -f docker-compose.monitoring.yml --profile alerting up -d
```

Then uncomment the alertmanager target in `prometheus/prometheus.yml`:

```yaml
alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093
```

And enable rule files:

```yaml
rule_files:
  - "alert.rules.yml"
```

## Troubleshooting

### Prometheus not scraping metrics

1. Ensure API is running and `/metrics` endpoint is accessible
2. Check Prometheus targets at http://localhost:9090/targets
3. Verify `host.docker.internal` resolves correctly

### Grafana dashboards not loading

1. Check provisioning logs: `docker logs vecterai-grafana`
2. Verify dashboard JSON syntax
3. Ensure datasource UID matches (`prometheus`)

### No data in dashboards

1. Verify Prometheus is scraping: http://localhost:9090/targets
2. Check metric names match your application
3. Ensure time range is appropriate

## Production Considerations

1. **Secure Grafana**
   - Change default password
   - Enable HTTPS
   - Configure proper authentication

2. **Retention Settings**
   - Prometheus: 15 days (configurable via `--storage.tsdb.retention.time`)
   - Increase for longer history requirements

3. **Resource Limits**
   - Add memory/CPU limits in production
   - Monitor Prometheus storage usage

4. **High Availability**
   - Consider Prometheus federation for scale
   - Use Grafana's built-in HA features or external database

## Metrics Exposed by VECTERAI

### HTTP Metrics
- `http_requests_total` - Counter of HTTP requests
- `http_request_duration_seconds` - Histogram of request durations
- `http_active_connections` - Gauge of active connections

### Node.js Metrics
- `nodejs_heap_size_used_bytes` - Heap memory used
- `nodejs_heap_size_total_bytes` - Total heap size
- `nodejs_eventloop_lag_seconds` - Event loop lag
- `process_cpu_seconds_total` - CPU time used

### Business Metrics
- `vecterai_calls_total` - Total voice calls
- `vecterai_appointments_total` - Total appointments booked
- `vecterai_messages_total` - Total messages sent
- `vecterai_leads_total` - Total leads created

### Database Metrics
- `prisma_query_total` - Total database queries
- `prisma_query_duration_seconds` - Query duration histogram
