const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
export default [
  { id: 'bak-1', at: ago(160), type: 'Manual', status: 'completed', size: 312000, note: 'Demonstration record' },
  { id: 'bak-2', at: ago(330), type: 'Scheduled', status: 'completed', size: 298000, note: 'Demonstration record' },
  { id: 'bak-3', at: ago(500), type: 'Scheduled', status: 'failed', size: 0, note: 'Demonstration record' },
];
