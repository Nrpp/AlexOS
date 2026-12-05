#!/bin/sh
# Resets the Pi 4's built-in Bluetooth chip when it hangs ("hci0: hardware
# error"): detaches and reattaches the UART driver, which reloads the
# firmware; bluetoothd picks the adapter back up and powers it on by itself.
# Run as root by bt-reset.service.
#
# Deliberately no `systemctl restart bluetooth`: it isn't needed, and here
# it waits ~90 s for bt-agent.service to stop and then drops every
# connection (phone, speaker) a second time.
set -eu
DRV=/sys/bus/serial/drivers/hci_uart_bcm
echo serial0-0 > "$DRV/unbind" 2>/dev/null || true
sleep 2
echo serial0-0 > "$DRV/bind"
