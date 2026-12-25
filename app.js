function collectFromGrid(raw, dow, iso, outArray) {
  if (!raw || !raw.grid) return;
  const dayGrid = raw.grid[dow] || raw.grid[iso];
  if (!dayGrid) return;

  Object.keys(dayGrid).forEach(function(pairNum) {
    const list = dayGrid[pairNum] || [];
    list.forEach(function(lesson) {
      if ((!lesson.df || iso >= lesson.df) && (!lesson.dt || iso <= lesson.dt)) {
        const auds = lesson.auditories || [];
        const rooms = auds.map(function(a) { return a.title.replace(/<[^>]*>/g, ''); }).join(', ');
        outArray.push({
          pair: pairNum,
          title: lesson.sbj || 'Без названия',
          type: lesson.type || '',
          room: rooms || lesson.location || '',
          teacher: lesson.teacher || ''
        });
      }
    });
  });
}
