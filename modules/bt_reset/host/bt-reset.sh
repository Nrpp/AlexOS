#!/bin/sh
# Resets the Pi 4's built-in Bluetooth chip when it hangs ("hci0: hardware
# error"): detaches and reattaches the UART driver (reloads the firmware),
# then restarts bluetoothd. Run as root by bt-reset.service.
set -eu
DRV=/sys/bus/serial/drivers/hci_uart_bcm
echo serial0-0 > "$DRV/unbind" 2>/dev/null || true
sleep 2
echo serial0-0 > "$DRV/bind"
sleep 3
systemctl restart bluetooth
