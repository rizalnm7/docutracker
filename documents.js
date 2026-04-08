const STATUSES = ['submit','review','scan','approval','reject','hold','out'];

const Documents = (() => {

  let allDocs      = [];
  let docTypes     = [];
  let people       = [];
  let activeFilter = 'all';
  let searchQuery  = '';
  let currentView  = 'list';
  let selectedDoc  = null;
  let currentUser  = null;

  /* ── FETCH ── */

  async function fetchAll() {
    const [docsRes, typesRes, peopleRes] = await Promise.all([
      db.from('documents')
        .select(`*, document_types(name), people!documents_current_holder_id_fkey(id, name, position, division), submitter:people!documents_submitted_by_fkey(id, name, position)`)
        .order('updated_at', { ascending: false }),
      db.from('document_types').select('*').order('name'),
      db.from('people').select('*').order('name'),
    ]);
    allDocs  = docsRes.data  || [];
    docTypes = typesRes.data || [];
    people   = peopleRes.data|| [];
  }

  async function fetchHistory(documentId) {
    const { data } = await db
      .from('document_status_history')
      .select(`*, people(name, position), users(full_name)`)
      .eq('document_id', documentId)
      .order('changed_at', { ascending: true });
    return data || [];
  }

  /* ── CRUD: DOCUMENTS ── */

  async function createDocument(payload) {
    const { data, error } = await db
      .from('documents')
      .insert({ ...payload, created_by: currentUser.id })
      .select()
      .single();
    if (error) throw error;

    if (payload.current_status) {
      await addStatusHistory(
        data.id,
        payload.current_status,
        payload.current_holder_id,
        'Dokumen dibuat',
        payload.submit_date || null
      );
    }
    return data;
  }

  async function updateDocument(id, payload) {
    const { error } = await db.from('documents').update(payload).eq('id', id);
    if (error) throw error;
  }

  async function deleteDocument(id) {
    const { error } = await db.from('documents').delete().eq('id', id);
    if (error) throw error;
  }

  async function addStatusHistory(documentId, status, holderId, notes, manualDatetime) {
    const payload = {
      document_id: documentId,
      status,
      holder_id:  holderId || null,
      notes:      notes    || null,
      changed_by: currentUser.id,
    };
    if (manualDatetime) payload.changed_at = manualDatetime;
    const { error } = await db.from('document_status_history').insert(payload);
    if (error) throw error;
  }

  /* ── CRUD: DOCUMENT TYPES ── */

  async function createDocType(name, description) {
    const { data, error } = await db
      .from('document_types')
      .insert({ name, description, created_by: currentUser.id })
      .select().single();
    if (error) throw error;
    return data;
  }

  async function deleteDocType(id) {
    const { error } = await db.from('document_types').delete().eq('id', id);
    if (error) throw error;
  }

  /* ── CRUD: PEOPLE ── */

  async function createPerson(payload) {
    const { data, error } = await db
      .from('people')
      .insert({ ...payload, created_by: currentUser.id })
      .select().single();
    if (error) throw error;
    return data;
  }

  async function deletePerson(id) {
    const { error } = await db.from('people').delete().eq('id', id);
    if (error) throw error;
  }

  /* ── FILTER & SEARCH ── */

  function getFiltered() {
    return allDocs.filter(d => {
      const matchStatus = activeFilter === 'all' || d.current_status === activeFilter;
      const q = searchQuery.toLowerCase();
      const matchSearch = !q
        || d.title?.toLowerCase().includes(q)
        || d.doc_number?.toLowerCase().includes(q)
        || d.area?.toLowerCase().includes(q)
        || d.people?.name?.toLowerCase().includes(q)
        || d.document_types?.name?.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }

  /* ── STATS ── */

  function getStats() {
    const stats = { total: allDocs.length };
    STATUSES.forEach(s => { stats[s] = allDocs.filter(d => d.current_status === s).length; });
    return stats;
  }

  /* ── EXPORT ── */

  async function exportExcel() {
    const rows = getFiltered().map(d => ({
      'No. Dokumen' : d.doc_number || '—',
      'Judul'       : d.title,
      'Jenis'       : d.document_types?.name || '—',
      'Area'        : d.area || '—',
      'Status'      : d.current_status,
      'Tgl Submit'  : d.submit_date ? new Date(d.submit_date).toLocaleDateString('id-ID') : '—',
      'Dibuat Oleh' : d.submitter?.name || '—',
      'Pemegang'    : d.people?.name || '—',
      'Jabatan'     : d.people?.position || '—',
      'Divisi'      : d.people?.division || '—',
      'Diperbarui'  : new Date(d.updated_at).toLocaleDateString('id-ID'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dokumen');
    XLSX.writeFile(wb, `dokumen-${new Date().toISOString().slice(0,10)}.xlsx`);
  }

  async function exportPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    const rows = getFiltered().map(d => [
      d.doc_number || '—',
      d.title?.length > 28 ? d.title.slice(0,28)+'…' : (d.title || '—'),
      d.document_types?.name || '—',
      d.area || '—',
      d.current_status,
      d.submit_date ? new Date(d.submit_date).toLocaleDateString('id-ID') : '—',
      d.submitter?.name || '—',
      d.people?.name || '—',
    ]);
    doc.setFontSize(14);
    doc.text('Laporan Document Tracker', 14, 14);
    doc.setFontSize(9);
    doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, 14, 20);
    doc.autoTable({
      startY: 26,
      head: [['No. Dokumen','Judul','Jenis','Area','Status','Tgl Submit','Dibuat Oleh','Pemegang']],
      body: rows,
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [37, 99, 235] },
    });
    doc.save(`dokumen-${new Date().toISOString().slice(0,10)}.pdf`);
  }

  return {
    fetchAll, fetchHistory,
    createDocument, updateDocument, deleteDocument, addStatusHistory,
    createDocType, deleteDocType,
    createPerson, deletePerson,
    getFiltered, getStats, exportExcel, exportPDF,
    get allDocs()    { return allDocs; },
    get docTypes()   { return docTypes; },
    get people()     { return people; },
    set activeFilter(v) { activeFilter = v; },
    get activeFilter()  { return activeFilter; },
    set searchQuery(v)  { searchQuery = v; },
    set currentView(v)  { currentView = v; },
    get currentView()   { return currentView; },
    set selectedDoc(v)  { selectedDoc = v; },
    get selectedDoc()   { return selectedDoc; },
    set currentUser(v)  { currentUser = v; },
    get currentUser()   { return currentUser; },
  };
})();
