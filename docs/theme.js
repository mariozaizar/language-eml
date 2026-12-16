(() => {
  const STORAGE_KEY = 'color-scheme';
  const meta = document.querySelector('meta[name="color-scheme"]');
  const toggleBtn = document.getElementById('theme-toggle');
  const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

  function getStoredScheme() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (_) {
      return null;
    }
  }

  function applyScheme(scheme) {
    if (!meta) return;
    meta.content = scheme === 'light' || scheme === 'dark' ? scheme : 'light dark';
  }

  if (toggleBtn && meta) {
    toggleBtn.addEventListener('click', () => {
      const systemScheme = darkMedia.matches ? 'dark' : 'light';
      const currentScheme = getStoredScheme() ?? systemScheme;
      const targetScheme = currentScheme === 'dark' ? 'light' : 'dark';

      if (targetScheme === systemScheme) {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        applyScheme(null);
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, targetScheme);
        } catch (_) {}
        applyScheme(targetScheme);
      }
    });

    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY) {
        applyScheme(event.newValue);
      }
    });
  }

  const copyBtn = document.getElementById('copy-cli');
  const cliCode = document.getElementById('cli-command');
  const copyStatus = document.getElementById('copy-status');
  let resetTimer = null;

  if (copyBtn && cliCode) {
    copyBtn.addEventListener('click', async () => {
      const text = cliCode.textContent?.trim() ?? '';
      if (!text) return;

      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = 'Copied';
        if (copyStatus) {
          copyStatus.textContent = 'Install command copied to clipboard.';
        }
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          copyBtn.textContent = 'Copy';
          if (copyStatus) {
            copyStatus.textContent = '';
          }
        }, 1800);
      } catch (_) {
        copyBtn.textContent = 'Copy failed';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 1800);
      }
    });
  }

  const lightbox = document.getElementById('screenshot-lightbox');
  const screenshotTrigger = document.getElementById('screenshot-trigger');
  const lightboxClose = document.getElementById('lightbox-close');

  if (lightbox instanceof HTMLDialogElement) {
    if (!('commandForElement' in HTMLButtonElement.prototype)) {
      screenshotTrigger?.addEventListener('click', () => {
        if (!lightbox.open) {
          lightbox.showModal();
        }
      });
      lightboxClose?.addEventListener('click', () => {
        lightbox.close();
      });
    }

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      lightbox.addEventListener('click', (event) => {
        if (event.target !== lightbox) return;
        const rect = lightbox.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isDialogContent) {
          lightbox.close();
        }
      });
    }
  }
})();
