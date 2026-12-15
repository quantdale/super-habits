import React from 'react';
import { RebootThemeProvider } from '@/reboot/theme';
import { RebootFXProvider } from '@/reboot/soundAndBurst';
import { RebootDataProvider } from '@/reboot/store/useRebootData';
import { RebootSessionProvider } from '@/reboot/store/useRebootSession';
import { RebootAppShell } from '@/reboot/shell/RebootAppShell';

export default function Index() {
  return (
    <RebootThemeProvider>
      <RebootFXProvider>
        <RebootDataProvider>
          <RebootSessionProvider>
            <RebootAppShell />
          </RebootSessionProvider>
        </RebootDataProvider>
      </RebootFXProvider>
    </RebootThemeProvider>
  );
}
