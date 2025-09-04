import { useEffect } from 'react';
import { platform } from '@tauri-apps/plugin-os';

export const usePlatform = () => {
  useEffect(() => {
    const setPlatform = () => {
      try {
        // platform() returns a string directly, not a promise
        const currentPlatform = platform();
        console.log('Platform:', currentPlatform);
        document.body.setAttribute('data-platform', currentPlatform);
      } catch (error) {
        console.error('Failed to get platform:', error);
        // Fallback to userAgent detection
        const userAgent = navigator.userAgent.toLowerCase();
        let platformName = 'unknown';
        if (userAgent.includes('mac')) {
          platformName = 'macos';
        } else if (userAgent.includes('win')) {
          platformName = 'windows';
        } else if (userAgent.includes('linux')) {
          platformName = 'linux';
        }
        console.log('Fallback platform:', platformName);
        document.body.setAttribute('data-platform', platformName);
      }
    };
    
    setPlatform();
  }, []);
};