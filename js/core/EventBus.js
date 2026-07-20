'use strict';
const EventBus = (() => {
  const listeners = {};
  const bus = {
    on(event, cb) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(cb);
      return () => bus.off(event, cb);
    },
    off(event, cb) {
      if (listeners[event]) listeners[event] = listeners[event].filter(l => l !== cb);
    },
    emit(event, data) {
      (listeners[event] || []).forEach(cb => { try { cb(data); } catch(e) { console.error('[EventBus]', e); } });
    },
    once(event, cb) {
      const wrapper = (data) => { cb(data); bus.off(event, wrapper); };
      return bus.on(event, wrapper);
    }
  };
  return bus;
})();
