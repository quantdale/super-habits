import React from 'react';
import { RebootThemeProvider } from '@/reboot/theme';
import { RebootFXProvider } from '@/reboot/soundAndBurst';
import { RebootDataProvider } from '@/reboot/store/useRebootData';
import { RebootAppShell } from '@/reboot/shell/RebootAppShell';

export default function Index() {
  return (
    <RebootThemeProvider>
      <RebootFXProvider>
        <RebootDataProvider>
          <RebootAppShell />
        </RebootDataProvider>
      </RebootFXProvider>
    </RebootThemeProvider>
  );
}
