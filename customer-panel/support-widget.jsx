import React from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@astryxdesign/core/Button';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { Query } from '@lucasmarkes/hairline/react';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import './support-widget-shell.css';

function SupportLauncher() {
  return (
    <Theme theme={neutralTheme}>
      <Button
        id="ffSupportLauncher"
        className="ffReactLauncher"
        label="Support"
        variant="primary"
        endContent={<Query aria-hidden="true" intensity={0.18} play={false} theme="light" />}
        aria-controls="ffSupportPanel"
        aria-expanded="false"
      />
    </Theme>
  );
}

function mountSupportLauncher() {
  if (!document.body || document.getElementById('ffSupportLauncherRoot')) return;
  const root = document.createElement('div');
  root.id = 'ffSupportLauncherRoot';
  document.body.append(root);
  createRoot(root).render(<SupportLauncher />);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountSupportLauncher, { once: true });
} else {
  mountSupportLauncher();
}
