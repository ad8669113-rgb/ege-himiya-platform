'use strict';
const RegistryManager = (() => {
  let manifest = null;

  return {
    async load() {
      const res = await fetch('data/manifest.json');
      if (!res.ok) throw new Error(`Не удалось загрузить manifest.json: HTTP ${res.status}`);
      manifest = await res.json();
      console.log(`[Registry] Загружено ${manifest.taskFiles.length} линий ЕГЭ`);
      EventBus.emit('registry:loaded', manifest);
      return manifest;
    },

    getManifest() { return manifest; },

    getLines() {
      if (!manifest) throw new Error('manifest.json не загружен');
      return manifest.taskFiles.filter(f => f.enabled !== false);
    },

    getLineEntry(lineNum) {
      if (!manifest) return null;
      return manifest.taskFiles.find(f => f.egeTaskNumber === Number(lineNum)) || null;
    },

    getFilePath(lineNum) {
      return this.getLineEntry(lineNum)?.file || null;
    },

    getReactionsPath() {
      return manifest?.reactionFile?.file || null;
    },

    isLoaded() { return manifest !== null; }
  };
})();
