# bt_reset

Shows on the phone page (`/movil`) whether the Pi's Bluetooth works, and a
**Reiniciar Bluetooth** button for when the built-in chip hangs
(`hci0: hardware error` in `dmesg`; `bluetoothctl show` says `Powered: no`
and it won't power back on).

The reset needs root on the host, so it lives in a tiny systemd unit the
API container starts over D-Bus. One-time install on the Pi:

```bash
sudo install -m 755 modules/bt_reset/host/bt-reset.sh /usr/local/sbin/bt-reset.sh
sudo install -m 644 modules/bt_reset/host/bt-reset.service /etc/systemd/system/bt-reset.service
sudo systemctl daemon-reload
```
