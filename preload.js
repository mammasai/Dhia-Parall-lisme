const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // العمال
  employeesList: () => ipcRenderer.invoke('employees:list'),
  employeesAdd: (data) => ipcRenderer.invoke('employees:add', data),
  employeesUpdate: (data) => ipcRenderer.invoke('employees:update', data),
  employeesDelete: (id) => ipcRenderer.invoke('employees:delete', id),

  // الحضور
  attendanceListByEmployee: (id) => ipcRenderer.invoke('attendance:listByEmployee', id),
  attendanceAdd: (data) => ipcRenderer.invoke('attendance:add', data),
  attendanceUpdate: (data) => ipcRenderer.invoke('attendance:update', data),
  attendanceDelete: (id) => ipcRenderer.invoke('attendance:delete', id),

  // الأجور
  wagesListByEmployee: (id) => ipcRenderer.invoke('wages:listByEmployee', id),
  wagesListAll: () => ipcRenderer.invoke('wages:listAll'),
  wagesAdd: (data) => ipcRenderer.invoke('wages:add', data),
  wagesTogglePaid: (data) => ipcRenderer.invoke('wages:togglePaid', data),
  wagesDelete: (id) => ipcRenderer.invoke('wages:delete', id),

  // الفواتير
  invoicesList: (search) => ipcRenderer.invoke('invoices:list', search),
  invoicesGet: (id) => ipcRenderer.invoke('invoices:get', id),
  invoicesCreate: (data) => ipcRenderer.invoke('invoices:create', data),
  invoicesDelete: (id) => ipcRenderer.invoke('invoices:delete', id),
  invoicePrintPdf: (html) => ipcRenderer.invoke('invoice:printPdf', html),

  // الديون
  debtsList: (search) => ipcRenderer.invoke('debts:list', search),
  debtsAdd: (data) => ipcRenderer.invoke('debts:add', data),
  debtsUpdate: (data) => ipcRenderer.invoke('debts:update', data),
  debtsTogglePaid: (data) => ipcRenderer.invoke('debts:togglePaid', data),
  debtsDelete: (id) => ipcRenderer.invoke('debts:delete', id)
});
