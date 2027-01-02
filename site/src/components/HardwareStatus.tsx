import { Text } from '@astryxdesign/core/Text';
import { HARDWARE_STATUS_LABEL, type HardwareStatus } from '../data/hardware';

/** Status word for a row of the hardware matrix: green when bench-tested, amber in beta. */
export function HardwareStatusText({ status }: { status: HardwareStatus }) {
  return (
    <Text type="mono-sm" color={status === 'bench' ? 'db' : 'caution'}>
      {status === 'bench' ? '●' : '○'} {HARDWARE_STATUS_LABEL[status]}
    </Text>
  );
}
