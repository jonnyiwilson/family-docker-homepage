# Home Assistant

The dashboard reads Home Assistant's own database, read-only, so it doesn't need an access key. This only works with the default SQLite database, on the same server.

In `.env`, set `HA_CONFIG` to your Home Assistant config folder and `HA_URL` to its address.

## Lights

1. List your lights by room in `site/site.json`, then set `"lights": true`. Leave out plugs that power appliances.
2. Make a long random secret with `openssl rand -hex 24`, and put it in `.env` as `LIGHT_WEBHOOK`.
3. Add this automation, with your own lights and the same secret:

```yaml
alias: Dashboard light buttons
triggers:
  - trigger: webhook
    webhook_id: PASTE_THE_SECRET_HERE
    allowed_methods: [POST]
    local_only: true
conditions:
  - condition: template
    value_template: >-
      {{ trigger.json.entity in ['light.example_lamp', 'light.example_kitchen']
         and trigger.json.to in ['on', 'off'] }}
actions:
  - action: "homeassistant.turn_{{ trigger.json.to }}"
    target:
      entity_id: "{{ trigger.json.entity }}"
mode: queued
```

The list in the automation is a second lock: even if someone finds the secret, only those lights can be switched.

## Energy

This needs the [Octopus Energy integration](https://github.com/BottlecapDave/HomeAssistant-OctopusEnergy). Add this to `site/site.json`, replacing the numbers with the ones in your own sensor names, and set `"energy": true`:

```json
"energy": {
  "electricity": "sensor.octopus_energy_electricity_SERIAL_MPAN_",
  "gas": "sensor.octopus_energy_gas_SERIAL_MPRN_",
  "electricityHistory": "octopus_energy:electricity_SERIAL_MPAN_previous_accumulative_cost",
  "gasHistory": "octopus_energy:gas_SERIAL_MPRN_previous_accumulative_cost"
}
```

Those numbers identify your meters, so keep them private. Then start it:

```bash
docker compose --profile energy up -d
```
