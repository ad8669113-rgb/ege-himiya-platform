'use strict';
const StudentProfile = (() => {
  function genId() {
    return 'student_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  }

  return {
    // Create a new student profile and return it.
    // Does NOT set this student as active — caller decides.
    create(name) {
      if (!name || !name.trim()) throw new Error('Имя ученика не может быть пустым');
      const now = Date.now();
      const profile = {
        id:        genId(),
        name:      name.trim(),
        createdAt: now,
        updatedAt: now,
      };
      StorageManager.saveStudentProfile(profile);
      EventBus.emit('student:created', { id: profile.id, name: profile.name });
      return profile;
    },

    // Return a student profile by id, or null.
    get(id) {
      return StorageManager.getStudentProfile(id);
    },

    // Return the currently active student profile, or null.
    getActive() {
      const id = StorageManager.getActiveStudentId();
      return id ? StorageManager.getStudentProfile(id) : null;
    },

    // Set the active student. Throws if the id does not exist.
    setActive(id) {
      if (!StorageManager.getStudentProfile(id)) throw new Error(`Ученик не найден: ${id}`);
      StorageManager.setActiveStudentId(id);
      EventBus.emit('student:activated', { id });
    },

    // Update mutable fields (name). Returns updated profile.
    update(id, { name } = {}) {
      const profile = StorageManager.getStudentProfile(id);
      if (!profile) throw new Error(`Ученик не найден: ${id}`);
      if (name !== undefined) {
        if (!name.trim()) throw new Error('Имя ученика не может быть пустым');
        profile.name = name.trim();
      }
      profile.updatedAt = Date.now();
      StorageManager.saveStudentProfile(profile);
      EventBus.emit('student:updated', { id, name: profile.name });
      return profile;
    },

    // Return all student profiles sorted by creation date.
    list() {
      return StorageManager._getStudentIndex()
        .map(id => StorageManager.getStudentProfile(id))
        .filter(Boolean)
        .sort((a, b) => a.createdAt - b.createdAt);
    },

    // Remove a student: clears all their scoped data, removes the profile,
    // and clears the active pointer if it pointed at this student.
    remove(id) {
      if (StorageManager.getActiveStudentId() === id) StorageManager.clearActiveStudent();
      StorageManager.clearStudentData(id);
      StorageManager.removeStudentProfile(id);
      EventBus.emit('student:removed', { id });
    },
  };
})();
