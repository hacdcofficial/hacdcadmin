const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
const u = (id, name, role, dept, status, h) => ({ id, name, email: `${id}@example.com`, roleId: role, department: dept, status, avatar: '', lastActive: ago(h) });
export default [
  u('usr-1', '[Sample] Super Admin', 'role-super', 'Administration', 'active', 0.2),
  u('usr-2', '[Sample] Site Admin', 'role-admin', 'Administration', 'active', 3),
  u('usr-3', '[Sample] Content Editor', 'role-editor', 'Media', 'active', 26),
  u('usr-4', '[Sample] Notice Manager', 'role-notice', 'Secretariat', 'active', 50),
  u('usr-5', '[Sample] Gallery Manager', 'role-gallery', 'Media', 'active', 5),
  u('usr-6', '[Sample] Executive Manager', 'role-exec', 'Secretariat', 'disabled', 400),
  u('usr-7', '[Sample] Viewer', 'role-viewer', 'Advisory', 'active', 90),
];
