/* Daycrest Play — family life: prayer requests, dates to remember (anniversaries and the like), the photo of the week,
   the family recipe box, game nights and the weekly family challenge. Needs the v2.3 server; on an older server each
   screen says it's waiting on the update. Pictures are shrunk on the phone before they're sent. */
(function () {
  Object.assign(ICONS, {
    pray: `<svg ${SV}><path d="M12 3c1.6 2 2.4 3.5 2.4 4.8a2.4 2.4 0 0 1-4.8 0C9.6 6.5 10.4 5 12 3z"/><rect x="8.5" y="11" width="7" height="10" rx="1.2"/><path d="M12 11v-1"/></svg>`,
    heart: `<svg ${SV}><path d="M12 20.5s-7.5-4.6-7.5-10.4A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.5c0 5.8-7.5 10.4-7.5 10.4z"/></svg>`,
    camera: `<svg ${SV}><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>`,
    book: `<svg ${SV}><path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11"/><path d="M9.5 8.5c0 1.2.8 2 2 2s2-.8 2-2M11.5 10.5V13"/></svg>`,
    dice: `<svg ${SV}><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><g fill="currentColor" stroke="none"><circle cx="8.3" cy="8.3" r="1.4"/><circle cx="15.7" cy="8.3" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="8.3" cy="15.7" r="1.4"/><circle cx="15.7" cy="15.7" r="1.4"/></g></svg>`,
    flag: `<svg ${SV}><path d="M5 21V4M5 4.5c4-2 7 2 11 0 1-.5 2-.6 3-.5v9c-1-.1-2 0-3 .5-4 2-7-2-11 0"/></svg>`,
    ring: `<svg ${SV}><circle cx="9" cy="13" r="5.5"/><circle cx="15" cy="13" r="5.5"/><path d="M10.5 4.5 12 3l1.5 1.5"/></svg>`,
    cal: `<svg ${SV}><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`,
    pin: `<svg ${SV}><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>`
  });
  const who = id => id === me()?.id ? 'You' : nameOf(id);
  const whose = id => id === me()?.id ? 'Your' : nameOf(id) + '\'s';
  const signInCard = what => h('div', { class: 'card center' }, icon('users'), h('h2', {}, 'Sign in to share with the family'), h('div', { class: 'muted' }, `${what} needs you signed in with your email.`),
    h('button', { class: 'btn pri', style: 'margin-top:12px', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in'));
  const waitCard = () => h('div', { class: 'card center' }, icon('info'), h('h2', {}, 'Coming with the next update'), h('div', { class: 'muted' }, 'This part is waiting on the Daycrest Play server update.'));
  const failCard = again => h('div', { class: 'card center' }, icon('info'), h('h2', {}, 'Couldn\'t load that'), h('div', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: again }, 'Try again'));
  let ADMIN = LS.get('amAdmin', false);
  async function famData() { const r = await api('family'); if (!r || !r.ok) throw new Error(r && r.error || 'old'); ADMIN = !!r.admin; LS.set('amAdmin', ADMIN); LS.set('famdata', r); return r; }
  async function loadInto(box, tok, what, again) {   // the family data, or a message in the box; null when there's nothing to draw
    try { const d = await famData(); return tok === navTok ? d : null; }
    catch (e) { if (tok !== navTok) return null; if (e.message === 'unknown' || e.message === 'old') { box.replaceChildren(waitCard()); return null; }
      const c = LS.get('famdata', null); if (c) { box.before(h('div', { class: 'note' }, icon('info'), 'Offline. Showing what you saw last.')); return c; } box.replaceChildren(failCard(again)); return null; }
  }
  const canEdit = by => by === me().id || ADMIN;
  const field = (label, el, id, hint) => { if (id) el.id = id; return [h('label', { for: id }, label, hint ? h('span', { class: 'muted', style: 'font-weight:400' }, ' ' + hint) : ''), el]; };
  const shortDay = iso => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const whenTxt = w => { const d = new Date(w); return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) + ' at ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(':00', ''); };
  const daysUntil = iso => Math.round((new Date(iso.slice(0, 10) + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);

  /* ---------------- pictures: shrink on the phone, then send ---------------- */
  async function shrink(file, max, q, limit) {
    let src; try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
    const W = src.width || src.naturalWidth, H = src.height || src.naturalHeight, s = Math.min(1, max / Math.max(W, H));
    const c = document.createElement('canvas'); c.width = Math.round(W * s); c.height = Math.round(H * s); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    let data = c.toDataURL('image/jpeg', q); while (data.length > limit && q > 0.35) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
    return { data, w: c.width, h: c.height };
  }
  function pickPhoto(onPick) { const i = h('input', { type: 'file', accept: 'image/*', style: 'display:none' }); i.addEventListener('change', async () => { const f = i.files[0]; i.remove(); if (!f) return;
      try { const [full, th] = await Promise.all([shrink(f, 1400, 0.8, 560000), shrink(f, 360, 0.7, 15000)]); onPick(full, th); } catch (e) { toast('Couldn\'t read that picture'); } });
    document.body.append(i); i.click(); }
  const picCache = {};
  async function fullPic(kind, id) { if (picCache[id]) return picCache[id]; const r = await api(kind, { op: kind === 'recipe' ? 'pic' : 'get', id }); if (r.ok) picCache[id] = r.data; return r.data; }
  function viewPhoto(p) {
    const img = h('img', { class: 'bigpic', src: p.thumb, alt: p.cap || 'Family photo' });
    openSheet('Photo', img, h('div', { class: 'piccap' }, avatar(p.by), h('div', { style: 'flex:1' }, h('b', {}, p.cap || 'No caption'), h('div', { class: 'small muted' }, `${who(p.by)} · ${p.hearts.length} heart${p.hearts.length === 1 ? '' : 's'}`)),
      canEdit(p.by) ? h('button', { class: 'btn quiet sm danger', onclick: async () => { closeSheet(); if (await confirmSheet('Remove this photo?', 'It comes off the photo of the week for everyone.', 'Remove', true)) act({ op: 'del', id: p.id }, 'Removed', 'photo', photos); } }, 'Remove') : ''));
    fullPic('photo', p.id).then(d => { if (d) img.src = d; }).catch(() => {});
  }

  /* ---------------- prayer requests ---------------- */
  async function prayer() {
    const tok = screen('Prayer requests'); keyHandler = null; if (!linked()) { view.append(signInCard('Prayer requests')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:180px' })); view.append(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Pray for each other'), h('div', { class: 'small muted' }, 'Share what\'s on your heart. The family gets a gentle ping, and you\'ll see who prayed.'),
      h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: () => addSheet() }, icon('pray'), 'Add a prayer request')), box);
    const D = await loadInto(box, tok, 'prayer', prayer); if (!D) return;
    const open = D.prayers.filter(p => !p.answered), done = D.prayers.filter(p => p.answered);
    const card = p => { const mine = p.by === me().id; const btn = h('button', { class: 'btn prbtn' + (p.mine ? ' on' : ''), 'aria-pressed': String(p.mine), onclick: () => pray(p) }, icon('pray'), p.mine ? 'Prayed' : 'I prayed');
      return h('div', { class: 'card pr' + (p.answered ? ' ans' : '') }, h('div', { class: 'prhead' }, avatar(p.by), h('div', { class: 'lt' }, h('b', {}, who(p.by)), h('span', { class: 'small muted' }, ago(p.ts) + (p.quiet ? ' · no ping sent' : ''))), p.about ? h('span', { class: 'pill' }, 'For ' + p.about) : ''),
        h('div', { class: 'prtext' }, p.text), p.answered ? h('div', { class: 'prans' }, h('b', {}, '🙌 Answered'), p.answered.note ? ' · ' + p.answered.note : '') : '',
        h('div', { class: 'prfoot' }, p.answered ? '' : btn, h('span', { class: 'small muted' }, p.prayed.length ? `${p.prayed.slice().sort((a, b) => (b === me().id) - (a === me().id)).map(who).join(', ')} prayed` : 'No one yet'),
          canEdit(p.by) ? h('button', { class: 'btn quiet sm', 'aria-label': 'More', onclick: () => more(p) }, '•••') : '')); };
    box.replaceChildren(...(open.length ? open.map(card) : [h('div', { class: 'card center muted' }, 'No open prayer requests right now.')]),
      done.length ? h('div', { class: 'sect' }, 'Answered prayers') : '', ...done.map(card));
    async function pray(p) { try { const r = await api('prayer', { op: 'pray', id: p.id }); if (r.ok) { toast(r.prayed ? 'Thank you for praying 🙏' : 'Taken off'); prayer(); } } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    function more(p) { const mine = p.by === me().id;
      openSheet('Prayer request', h('div', { class: 'q' }, 'Prayer request'), h('div', { class: 'acts col' },
        mine && !p.answered ? h('button', { class: 'btn pri block', onclick: () => answerSheet(p) }, '🙌 Mark it answered') : '',
        mine && p.answered ? h('button', { class: 'btn block', onclick: () => act({ op: 'answer', id: p.id, undo: true }, 'Moved back to open') }, 'Move back to open') : '',
        mine ? h('button', { class: 'btn block', onclick: () => addSheet(p) }, 'Edit') : '',
        h('button', { class: 'btn quiet block danger', onclick: async () => { closeSheet(); if (await confirmSheet('Delete this request?', 'It goes for everyone.', 'Delete', true)) act({ op: 'del', id: p.id }, 'Deleted'); } }, 'Delete'))); }
    function answerSheet(p) { const t = h('textarea', { rows: 3, maxlength: 300, placeholder: 'What happened? (optional)' });
      openSheet('Answered', h('div', { class: 'kick' }, 'Praise report'), h('div', { class: 'q' }, 'How was it answered?'), t, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => act({ op: 'answer', id: p.id, note: t.value }, 'Shared with the family 🙌') }, 'Share'))); }
  }
  async function act(body, msg, kind = 'prayer', after) { try { const r = await api(kind, body); if (!r.ok) { toast(r.reason === 'notyours' ? 'Only the person who added it can change that' : 'Couldn\'t save that'); return r; } closeSheet(); if (msg) toast(msg); (after || routes[kind] || prayer)(); return r; } catch (e) { toast('Couldn\'t save: ' + e.message); } }
  function addSheet(p) {
    const t = h('textarea', { rows: 4, maxlength: 400, placeholder: 'What can the family pray for?' }); if (p) t.value = p.text;
    const a = h('input', { type: 'text', maxlength: 40, placeholder: 'Dad, a friend, our trip…', value: p ? p.about : '' });
    const q = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Don\'t ping the family' });
    openSheet('Prayer request', h('div', { class: 'kick' }, p ? 'Edit' : 'New'), h('div', { class: 'q' }, 'Prayer request'), t, ...field('Who or what is it for?', a, 'prAbout', '(optional)'),
      p ? '' : h('div', { class: 'li', style: 'border:0;padding:10px 0 0' }, h('div', { class: 'lt' }, h('b', {}, 'Keep it quiet'), h('span', { class: 'small muted' }, 'Post it without pinging everyone')), h('label', { class: 'sw', style: 'margin:0' }, q, h('i', {}))),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { if (!t.value.trim()) { toast('Write the request first'); return; }
        act(p ? { op: 'edit', id: p.id, text: t.value, about: a.value } : { op: 'add', text: t.value, about: a.value, quiet: q.checked }, p ? 'Saved' : 'Shared with the family'); } }, p ? 'Save' : 'Share')));
  }

  /* ---------------- dates to remember ---------------- */
  const ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const KIND_LBL = { wedding: 'Wedding', memorial: 'Remembering', other: 'Other date' };
  const annivSub = a => { const n = daysTo(a); const yrs = a.y ? (new Date().getFullYear() + (n > 0 && new Date(new Date().getFullYear(), a.m - 1, a.d) < new Date(today() + 'T00:00:00') ? 1 : 0)) - a.y : 0;
    return `${MONTHS[a.m - 1].slice(0, 3)} ${a.d}` + (yrs > 0 ? (a.kind === 'wedding' ? ` · ${ordinal(yrs)} anniversary` : ` · ${yrs} year${yrs === 1 ? '' : 's'}`) : ''); };
  HOOK.datesRows = (st, pid) => ((st && st.fam && st.fam.annivs) || []).map(a => ({ n: daysTo(a), el: n => h('div', { class: 'li' + (n === 0 ? ' me' : '') }, h('div', { class: 'gi ' + (a.kind === 'memorial' ? 'ink' : a.kind === 'wedding' ? 'wine' : 'blue') + ' avgi', 'aria-hidden': 'true' }, icon(a.kind === 'wedding' ? 'ring' : a.kind === 'memorial' ? 'heart' : 'cal')),
    h('div', { class: 'lt' }, h('b', {}, a.title), h('span', { class: 'small muted' }, KIND_LBL[a.kind] + ' · ' + annivSub(a))), n === 0 ? h('span', { class: 'pill go' }, 'Today') : n === 1 ? h('span', { class: 'pill' }, 'Tomorrow') : n < 14 ? h('span', { class: 'pill' }, `In ${n} days`) : '') }));
  HOOK.datesToday = st => ((st && st.fam && st.fam.annivs) || []).filter(a => daysTo(a) === 0).map(a => { const yrs = a.y ? new Date().getFullYear() - a.y : 0;
    return a.kind === 'memorial' ? `Remembering ${a.title} today 🕯️` : a.kind === 'wedding' ? `Happy ${yrs > 0 ? ordinal(yrs) + ' ' : ''}anniversary, ${a.title}! 💍` : `Today: ${a.title}`; });
  async function dates() {
    const tok = screen('Dates to remember', false, 'fam'); keyHandler = null; if (!linked()) { view.append(signInCard('Dates to remember')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:160px' })); view.append(box);
    const D = await loadInto(box, tok, 'dates', dates); if (!D) return;
    const list = D.annivs.map(a => ({ ...a, n: daysTo(a) })).sort((a, b) => a.n - b.n);
    box.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Anniversaries and other days'), h('div', { class: 'small muted' }, 'Wedding anniversaries, days you remember someone, the day you moved in. They show with the birthdays on the Family tab and in the daily reminder on the day.'),
        h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: () => edit() }, icon('cal'), 'Add a date')),
      list.length ? h('div', { class: 'list' }, list.map(a => h('div', { class: 'li' }, h('div', { class: 'gi ' + (a.kind === 'memorial' ? 'ink' : a.kind === 'wedding' ? 'wine' : 'blue') + ' avgi', 'aria-hidden': 'true' }, icon(a.kind === 'wedding' ? 'ring' : a.kind === 'memorial' ? 'heart' : 'cal')),
        h('div', { class: 'lt' }, h('b', {}, a.title), h('span', { class: 'small muted' }, [KIND_LBL[a.kind], annivSub(a), a.who.length ? a.who.map(who).join(' & ') : ''].filter(Boolean).join(' · '))),
        canEdit(a.by) ? h('button', { class: 'btn quiet', onclick: () => edit(a) }, 'Edit') : ''))) : h('div', { class: 'card center muted' }, 'No dates yet.'));
    function edit(a) {
      let kind = a ? a.kind : 'wedding'; const t = h('input', { type: 'text', maxlength: 50, placeholder: 'Clay and Kristin', value: a ? a.title : '' }); const f = bdayFields(a || {}, 'an'); const sel = new Set(a ? a.who : []);
      const hint = h('div', { class: 'small muted', style: 'margin-top:6px' }); const setHint = () => hint.textContent = kind === 'wedding' ? 'Write the couple, like "Clay and Kristin". The reminder says "Today is Clay and Kristin\'s 12th anniversary".' : kind === 'memorial' ? 'Write who you remember, like "Grandpa Joe".' : 'Write what the day is, like "We moved to Kentucky".'; setHint();
      openSheet('Date', h('div', { class: 'kick' }, a ? 'Edit' : 'New date'), ...chipRow('What kind of day?', [['wedding', 'Anniversary'], ['memorial', 'Remembering'], ['other', 'Other']], () => kind, v => { kind = v; setHint(); }),
        ...field('Name', t, 'anTitle'), hint, h('label', {}, 'Date ', h('span', { class: 'muted', style: 'font-weight:400' }, '(the year is optional; it counts the years)')), f.el,
        h('div', { class: 'q sm' }, 'Whose day is it? ', h('span', { class: 'muted', style: 'font-weight:400' }, '(optional)')), h('div', { class: 'chips' }, players().map(p => h('button', { class: 'chip' + (sel.has(p.id) ? ' on' : ''), 'aria-pressed': String(sel.has(p.id)), onclick: e => { sel.has(p.id) ? sel.delete(p.id) : sel.add(p.id); e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', String(sel.has(p.id))); } }, p.name))),
        h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { const v = f.val(); if (!t.value.trim()) { toast('Give it a name'); return; } if (!v.m || !v.d) { toast('Pick the month and day'); return; }
          act({ op: a ? 'edit' : 'add', id: a && a.id, title: t.value, kind, m: v.m, d: v.d, y: v.y, who: [...sel] }, 'Saved', 'anniv', dates); } }, 'Save')),
        a ? h('button', { class: 'btn quiet block danger', style: 'margin-top:10px', onclick: async () => { closeSheet(); if (await confirmSheet(`Delete ${a.title}?`, '', 'Delete', true)) act({ op: 'del', id: a.id }, 'Deleted', 'anniv', dates); } }, 'Delete this date') : '');
    }
  }

  /* ---------------- photo of the week ---------------- */
  async function photos() {
    const tok = screen('Photo of the week', false, 'fam'); keyHandler = null; if (!linked()) { view.append(signInCard('The photo of the week')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:260px' })); view.append(box);
    const D = await loadInto(box, tok, 'photos', photos); if (!D) return; const P = D.photos;
    const win = P.winners[0] && daysUntil(P.winners[0].week) >= -13 ? P.winners[0] : null; const mineNow = P.entries.find(e => e.by === me().id);
    const out = [];
    if (win) { const img = h('img', { class: 'potw', src: win.thumb, alt: win.cap || 'Photo of the week' }); fullPic('photo', win.id).then(d => { if (d) img.src = d; }).catch(() => {});
      out.push(h('button', { class: 'card potwcard', onclick: () => viewPhoto(win) }, h('div', { class: 'kick' }, '🏆 Photo of the week'), img, h('div', { class: 'piccap' }, avatar(win.by), h('div', {}, h('b', {}, win.cap || 'Untitled'), h('div', { class: 'small muted' }, `${who(win.by)} · ${win.hearts.length} heart${win.hearts.length === 1 ? '' : 's'} · week of ${shortDay(win.week)}`))))); }
    const left = daysUntil(P.ends); out.push(h('div', { class: 'sect' }, 'This week\'s photos'));
    out.push(h('div', { class: 'card' }, h('div', { class: 'small muted' }, (mineNow ? 'You\'ve posted yours. Post another to swap it.' : 'Everyone posts one photo a week. Give hearts to your favourites; the most-loved one is next week\'s photo of the week.') + ' ' + (left <= 1 ? 'Hearts close tonight.' : `Hearts close in ${left} days.`)),
      h('button', { class: 'btn ' + (mineNow ? '' : 'pri ') + 'block', style: 'margin-top:12px', onclick: add }, icon('camera'), mineNow ? 'Swap your photo' : 'Add your photo')));
    out.push(P.entries.length ? h('div', { class: 'picgrid' }, P.entries.map(e => { const mine = e.by === me().id, on = e.hearts.includes(me().id);
      return h('div', { class: 'pictile' }, h('button', { class: 'picbtn', 'aria-label': 'Open ' + (e.cap || 'photo'), onclick: () => viewPhoto(e) }, h('img', { src: e.thumb, alt: e.cap || 'Photo', loading: 'lazy' })),
        h('div', { class: 'picmeta' }, h('div', { class: 'lt' }, h('b', {}, e.cap || 'Untitled'), h('span', { class: 'small muted' }, who(e.by))),
          mine ? h('span', { class: 'heart own', title: 'Yours' }, icon('heart'), String(e.hearts.length)) : h('button', { class: 'heart' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': on ? 'Take your heart back' : 'Give a heart', onclick: () => heart(e) }, icon('heart'), String(e.hearts.length)),
          '')); }))
      : h('div', { class: 'card center muted' }, 'No photos yet this week. Be the first!'));
    const past = P.winners.filter(w => w !== win); if (past.length) out.push(h('div', { class: 'sect' }, 'Past photos of the week'), h('div', { class: 'picgrid sm' }, past.map(w => h('button', { class: 'picbtn', onclick: () => viewPhoto(w), 'aria-label': `Week of ${shortDay(w.week)}` }, h('img', { src: w.thumb, alt: w.cap || 'Photo', loading: 'lazy' }), h('span', { class: 'picwk' }, shortDay(w.week))))));
    box.replaceChildren(...out);
    async function heart(e) { try { const r = await api('photo', { op: 'heart', id: e.id }); if (r.ok) photos(); else toast(r.reason === 'closed' ? 'Hearts for that week are closed' : 'Couldn\'t save that'); } catch (x) { toast('Couldn\'t save: ' + x.message); } }
    function add() { pickPhoto((full, th) => { const cap = h('input', { type: 'text', maxlength: 120, placeholder: 'Say something about it' });
      const send = h('button', { class: 'btn pri', onclick: async () => { send.disabled = true; send.textContent = 'Sending…'; const r = await act({ op: 'add', data: full.data, thumb: th.data, w: full.w, h: full.h, cap: cap.value }, 'Posted for the family', 'photo', photos); if (!r || !r.ok) { send.disabled = false; send.textContent = 'Post'; } } }, 'Post');
      openSheet('Your photo', h('div', { class: 'kick' }, 'Photo of the week'), h('img', { class: 'bigpic', src: full.data, alt: 'Your photo' }), ...field('Caption', cap, 'phCap', '(optional)'), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), send)); }); }
  }

  /* ---------------- the recipe box ---------------- */
  let rFilter = '', rTag = '';
  async function recipes() {
    const tok = screen('Recipe box', false, 'fam'); keyHandler = null; if (!linked()) { view.append(signInCard('The recipe box')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:200px' })); view.append(box);
    const D = await loadInto(box, tok, 'recipes', recipes); if (!D) return;
    const tags = [...new Set(D.recipes.flatMap(r => r.tags))].sort();
    const q = h('input', { type: 'search', placeholder: 'Search recipes', value: rFilter, 'aria-label': 'Search recipes', oninput: () => { rFilter = q.value; draw(); } });
    const list = h('div', {});
    box.replaceChildren(h('button', { class: 'btn pri block', onclick: () => go('recipe-new') }, icon('book'), 'Add a family recipe'), h('div', { style: 'margin-top:12px' }, q),
      h('div', { class: 'chips scroll', role: 'group', 'aria-label': 'Filter' }, [['', 'All'], ['*', '★ Favourites'], ...tags.map(t => [t, t])].map(([v, l]) => h('button', { class: 'chip' + (rTag === v ? ' on' : ''), 'aria-pressed': String(rTag === v), onclick: e => { rTag = v; e.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); draw(); } }, l))), list);
    function draw() { const s = rFilter.trim().toLowerCase();
      const rs = D.recipes.filter(r => (!rTag || (rTag === '*' ? r.stars.includes(me().id) : r.tags.includes(rTag))) && (!s || (r.title + ' ' + r.from + ' ' + r.tags.join(' ')).toLowerCase().includes(s)));
      list.replaceChildren(...(rs.length ? rs.map(r => h('button', { class: 'card game rcard', type: 'button', onclick: () => go('recipe-' + r.id) }, r.thumb ? h('img', { class: 'rthumb', src: r.thumb, alt: '' }) : h('div', { class: 'gi green' }, icon('book')),
        h('div', { class: 'meta' }, h('b', {}, r.title), h('div', { class: 'small muted' }, [r.from, r.mins ? mins(r.mins) : '', r.serves ? 'serves ' + r.serves : ''].filter(Boolean).join(' · ') || 'Family recipe')),
        r.stars.length ? h('span', { class: 'pill' + (r.stars.includes(me().id) ? ' starp' : '') }, '★ ' + r.stars.length) : icon('chev', 'chev')))
        : [h('div', { class: 'card center muted' }, D.recipes.length ? 'Nothing matches.' : 'The recipe box is empty. Add the first family recipe!')])); }
    draw();
  }
  const mins = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  async function recipe(arg) {
    if (arg === 'new' || (arg || '').startsWith('edit-')) return recipeForm(arg === 'new' ? null : arg.slice(5));
    const tok = screen('Recipe', false, 'recipes'); keyHandler = null; if (!linked()) { view.append(signInCard('The recipe box')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:300px' })); view.append(box);
    let R; try { const r = await api('recipe', { op: 'get', id: arg }); if (!r.ok) throw new Error(r.reason || r.error); R = r.r; } catch (e) { if (tok === navTok) box.replaceChildren(e.message === 'unknown' ? waitCard() : h('div', { class: 'card center muted' }, 'That recipe isn\'t in the box any more.')); return; }
    if (tok !== navTok) return; setTitle(R.title);
    const ck = LS.get('rck-' + R.id, {}); const starOn = R.stars.includes(me().id);
    const pic = R.hasPic ? h('img', { class: 'rpic', src: R.thumb, alt: R.title }) : ''; if (pic) fullPic('recipe', R.id).then(d => { if (d) pic.src = d; }).catch(() => {});
    let lock = null; const wake = h('button', { class: 'btn quiet', onclick: async () => { try { if (lock) { await lock.release(); lock = null; } else { lock = await navigator.wakeLock.request('screen'); screen.leave.push(() => lock && lock.release()); } wake.textContent = lock ? 'Screen stays on' : 'Keep screen on'; wake.classList.toggle('on', !!lock); } catch (e) { toast('This phone won\'t keep the screen on'); } } }, 'Keep screen on');
    box.replaceChildren(pic, h('div', { class: 'card' }, h('h1', { class: 'rtitle' }, R.title), h('div', { class: 'small muted' }, [R.from ? 'From ' + R.from : '', 'added by ' + who(R.by)].filter(Boolean).join(' · ')),
        h('div', { class: 'row', style: 'margin-top:10px;gap:6px' }, R.mins ? h('span', { class: 'pill' }, icon('clock'), mins(R.mins)) : '', R.serves ? h('span', { class: 'pill' }, 'Serves ' + R.serves) : '', ...R.tags.map(t => h('span', { class: 'pill' }, t))),
        h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn' + (starOn ? ' on' : ''), 'aria-pressed': String(starOn), onclick: star }, starOn ? '★ Favourite' : '☆ Favourite'), h('button', { class: 'btn', onclick: cooked }, 'We made it'), 'wakeLock' in navigator ? wake : '')),
      h('div', { class: 'sect withmore' }, 'Ingredients', Object.keys(ck).length ? h('button', { class: 'linkbtn', onclick: () => { LS.set('rck-' + R.id, {}); recipe(arg); } }, 'Clear ticks') : ''),
      h('div', { class: 'list ing' }, R.ing.map((x, i) => { const c = h('input', { type: 'checkbox', id: 'ing' + i }); c.checked = !!ck[i]; c.addEventListener('change', () => { ck[i] = c.checked || undefined; LS.set('rck-' + R.id, ck); });
        return h('label', { class: 'li ingli', for: 'ing' + i }, c, h('span', {}, x)); })),
      R.steps.length ? h('div', { class: 'sect' }, 'Steps') : '', R.steps.length ? h('ol', { class: 'steps' }, R.steps.map(s => h('li', {}, s))) : '',
      R.note ? h('div', { class: 'note' }, icon('info'), R.note) : '',
      R.log.length ? h('div', { class: 'sect' }, 'Made it') : '', R.log.length ? h('div', { class: 'list' }, R.log.map(l => h('div', { class: 'li' }, avatar(l.p), h('div', { class: 'lt' }, h('b', {}, who(l.p)), h('span', { class: 'small muted' }, ago(l.ts) + (l.note ? ` · "${l.note}"` : '')))))) : '',
      h('div', { class: 'row', style: 'margin-top:16px' }, navigator.share ? h('button', { class: 'btn quiet', onclick: share }, icon('share'), 'Share') : '', canEdit(R.by) ? h('button', { class: 'btn quiet', onclick: () => go('recipe-edit-' + R.id) }, 'Edit') : '',
        canEdit(R.by) ? h('button', { class: 'btn quiet danger', onclick: async () => { if (await confirmSheet(`Delete ${R.title}?`, 'It comes out of the recipe box for everyone.', 'Delete', true)) act({ op: 'del', id: R.id }, 'Deleted', 'recipe', recipes); } }, 'Delete') : ''));
    async function star() { try { await api('recipe', { op: 'star', id: R.id }); recipe(arg); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    function cooked() { const n = h('input', { type: 'text', maxlength: 140, placeholder: 'How did it turn out? (optional)' });
      openSheet('We made it', h('div', { class: 'q' }, `You made ${R.title}`), n, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => act({ op: 'cooked', id: R.id, note: n.value }, 'Nice! 🍽️', 'recipe', () => recipe(arg)) }, 'Save'))); }
    function share() { navigator.share({ title: R.title, text: `${R.title}${R.from ? ' (' + R.from + ')' : ''}\n\nIngredients\n${R.ing.map(x => '• ' + x).join('\n')}\n\nSteps\n${R.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}${R.note ? '\n\n' + R.note : ''}` }).catch(() => {}); }
  }
  async function recipeForm(id) {
    const tok = screen(id ? 'Edit recipe' : 'New recipe', false, id ? 'recipe-' + id : 'recipes'); keyHandler = null; if (!linked()) { view.append(signInCard('The recipe box')); return; }
    let R = { title: '', from: '', serves: '', mins: '', tags: [], ing: [], steps: [], note: '' };
    if (id) { try { const r = await api('recipe', { op: 'get', id }); if (!r.ok) throw new Error('gone'); R = r.r; } catch (e) { view.append(h('div', { class: 'card center muted' }, 'Couldn\'t load that recipe.')); return; } if (tok !== navTok) return; }
    const t = h('input', { type: 'text', maxlength: 60, value: R.title, placeholder: 'Grandma\'s apple pie' }), fr = h('input', { type: 'text', maxlength: 40, value: R.from, placeholder: 'Grandma' });
    const sv = h('input', { type: 'text', maxlength: 12, value: R.serves, placeholder: '6' }), mn = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 1440, value: R.mins || '', placeholder: '45' });
    const tg = h('input', { type: 'text', maxlength: 120, value: R.tags.join(', '), placeholder: 'Dessert, Holidays' });
    const ing = h('textarea', { rows: 6, placeholder: '6 apples\n1 cup sugar\n2 pie crusts' }); ing.value = R.ing.join('\n');
    const st = h('textarea', { rows: 6, placeholder: 'Peel and slice the apples.\nMix with the sugar.\nBake 45 minutes at 375°F.' }); st.value = R.steps.join('\n');
    const nt = h('textarea', { rows: 2, maxlength: 400, placeholder: 'The story behind it, or a tip' }); nt.value = R.note;
    let newPic = null, dropPic = false; const prev = h('div', { class: 'rpicprev' }); const paintPic = () => prev.replaceChildren(...(newPic ? [h('img', { src: newPic.th.data, alt: '' })] : R.hasPic && !dropPic ? [h('img', { src: R.thumb, alt: '' })] : []));
    paintPic(); const saveBtn = h('button', { class: 'btn pri block', style: 'margin-top:16px', onclick: save }, 'Save recipe');
    view.append(h('div', { class: 'card' }, ...field('Name', t, 'rT'), ...field('Whose recipe?', fr, 'rF', '(optional)'), h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:10px' }, h('div', { style: 'flex:1' }, ...field('Serves', sv, 'rS')), h('div', { style: 'flex:1' }, ...field('Minutes', mn, 'rM'))),
      ...field('Tags', tg, 'rG', '(comma between)'), ...field('Ingredients', ing, 'rI', '(one per line)'), ...field('Steps', st, 'rP', '(one per line)'), ...field('Note', nt, 'rN', '(optional)'),
      h('label', {}, 'Picture ', h('span', { class: 'muted', style: 'font-weight:400' }, '(optional)')), prev, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => pickPhoto((full, th) => { newPic = { full, th }; dropPic = false; paintPic(); }) }, icon('camera'), R.hasPic || newPic ? 'Change picture' : 'Add a picture'),
        R.hasPic || newPic ? h('button', { class: 'btn quiet', onclick: () => { newPic = null; dropPic = true; paintPic(); } }, 'Remove') : ''), saveBtn));
    async function save() {
      const recipe = { title: t.value, from: fr.value, serves: sv.value, mins: +mn.value || 0, tags: tg.value.split(',').map(x => x.trim()).filter(Boolean), ing: ing.value, steps: st.value, note: nt.value };
      if (!recipe.title.trim()) { t.focus(); toast('Give it a name'); return; } if (!ing.value.trim()) { ing.focus(); toast('Add the ingredients'); return; }
      saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
      try { const r = await api('recipe', { op: id ? 'edit' : 'add', id, recipe, ...(newPic ? { data: newPic.full.data, thumb: newPic.th.data } : {}), nopic: dropPic && !newPic });
        if (!r.ok) throw new Error(r.reason === 'notyours' ? 'only the person who added it can change it' : 'check the name and ingredients'); if (newPic) picCache[r.id] = newPic.full.data; toast(id ? 'Saved' : 'Added to the recipe box'); go('recipe-' + r.id); }
      catch (e) { saveBtn.disabled = false; saveBtn.textContent = 'Save recipe'; toast('Couldn\'t save: ' + e.message); }
    }
  }

  /* ---------------- game night ---------------- */
  const RSVP = [['yes', 'I\'m in'], ['maybe', 'Maybe'], ['no', 'Can\'t make it']];
  async function night(arg) {
    if (arg === 'new' || (arg || '').startsWith('edit-')) return nightForm(arg === 'new' ? null : arg.slice(5));
    const tok = screen('Game night', false, 'fam'); keyHandler = null; if (!linked()) { view.append(signInCard('Game night')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:220px' })); view.append(box);
    const D = await loadInto(box, tok, 'night', () => night(arg)); if (!D) return; const N = D.nights;
    if (!arg) { const card = n => h('button', { class: 'card game', type: 'button', onclick: () => go('night-' + n.id) }, h('div', { class: 'gi wine' }, icon('dice')), h('div', { class: 'meta' }, h('b', {}, whenTxt(n.when)), h('div', { class: 'small muted' }, [n.where, 'hosted by ' + who(n.host).replace(/^You$/, 'you'), `${Object.values(n.rsvp).filter(v => v === 'yes').length} coming`].filter(Boolean).join(' · '))),
        n.rsvp[me().id] ? icon('chev', 'chev') : h('span', { class: 'pill turn' }, 'Are you in?'));
      const pastCard = n => h('button', { class: 'card game', type: 'button', onclick: () => go('night-' + n.id) }, h('div', { class: 'gi ink' }, icon('trophy')), h('div', { class: 'meta' }, h('b', {}, shortDay(n.when.slice(0, 10)) + (n.where ? ' · ' + n.where : '')),
        h('div', { class: 'small muted' }, n.results.length ? n.results.map(r => `${r.game}: ${who(r.w)}`).join(' · ') : 'No winners recorded')), icon('chev', 'chev'));
      box.replaceChildren(h('button', { class: 'btn pri block', onclick: () => go('night-new') }, icon('dice'), 'Plan a game night'), N.upcoming.length ? h('div', { class: 'sect' }, 'Coming up') : '', ...N.upcoming.map(card),
        !N.upcoming.length ? h('div', { class: 'card center muted', style: 'margin-top:12px' }, 'Nothing planned yet. Pick a night and invite everyone.') : '', N.past.length ? h('div', { class: 'sect' }, 'Past game nights') : '', ...N.past.map(pastCard));
      return; }
    const n = N.upcoming.concat(N.past).find(x => x.id === arg); if (!n) { box.replaceChildren(h('div', { class: 'card center muted' }, 'That game night isn\'t there any more.')); return; }
    const past = N.past.includes(n), host = n.host === me().id || canEdit(n.by); const r = n.rsvp[me().id] || '';
    const group = v => players().filter(p => n.rsvp[p.id] === v); const noAns = players().filter(p => !n.rsvp[p.id]);
    const add = h('input', { type: 'text', maxlength: 40, placeholder: 'Add something to bring', 'aria-label': 'Add something to bring' });
    box.replaceChildren(h('div', { class: 'card nighthero' }, h('div', { class: 'kick' }, past ? 'Game night' : daysUntil(n.when) === 0 ? 'Tonight!' : daysUntil(n.when) === 1 ? 'Tomorrow' : `In ${daysUntil(n.when)} days`), h('h2', {}, whenTxt(n.when)),
        h('div', { class: 'muted' }, [n.where ? h('span', { class: 'iconline' }, icon('pin'), n.where) : '', h('span', { class: 'iconline' }, avatar(n.host), 'Hosted by ' + who(n.host).replace(/^You$/, 'you'))]), n.note ? h('div', { class: 'small', style: 'margin-top:8px' }, n.note) : '',
        past ? '' : h('div', { class: 'chips', role: 'group', 'aria-label': 'Are you coming?', style: 'margin-top:12px' }, RSVP.map(([v, l]) => h('button', { class: 'chip' + (r === v ? ' on' : ''), 'aria-pressed': String(r === v), onclick: () => rsvp(v) }, l))),
        past ? '' : h('button', { class: 'btn quiet sm', style: 'margin-top:10px', onclick: ics }, icon('cal'), 'Add to my calendar')),
      past && n.results.length ? h('div', { class: 'sect' }, 'Winners') : '', past && n.results.length ? h('div', { class: 'list' }, n.results.map(x => h('div', { class: 'li' }, avatar(x.w), h('div', { class: 'lt' }, h('b', {}, who(x.w)), h('span', { class: 'small muted' }, x.game)), h('span', { class: 'pill go' }, '🏆')))) : '',
      h('div', { class: 'sect' }, 'Who\'s coming'), h('div', { class: 'list' }, [['yes', 'Coming'], ['maybe', 'Maybe'], ['no', 'Can\'t make it']].map(([v, l]) => group(v).length ? h('div', { class: 'li' }, h('div', { class: 'faces' }, group(v).map(p => avatar(p.id, p.name))), h('div', { class: 'lt' }, h('b', {}, l), h('span', { class: 'small muted' }, group(v).map(p => who(p.id)).join(', ')))) : ''),
        noAns.length ? h('div', { class: 'li' }, h('div', { class: 'lt' }, h('b', {}, 'Haven\'t said'), h('span', { class: 'small muted' }, noAns.map(p => who(p.id)).join(', ')))) : ''),
      n.games.length ? h('div', { class: 'sect' }, 'Games') : '', n.games.length ? h('div', { class: 'chips' }, n.games.map(g => h('span', { class: 'chip static' }, g))) : '',
      past ? '' : h('div', { class: 'sect' }, 'Bring list'), past ? '' : h('div', { class: 'list' }, n.bring.map((it, i) => h('div', { class: 'li' }, h('div', { class: 'lt' }, h('b', {}, it.item), h('span', { class: 'small muted' }, it.by ? who(it.by) + (it.by === me().id ? '\'re bringing it' : ' is bringing it') : 'Nobody yet')),
          !it.by ? h('button', { class: 'btn quiet', onclick: () => bring({ i }) }, 'I\'ll bring it') : it.by === me().id ? h('button', { class: 'btn quiet', onclick: () => bring({ i }) }, 'Let it go') : '')),
        h('div', { class: 'li' }, h('div', { class: 'row', style: 'flex-wrap:nowrap;width:100%' }, add, h('button', { class: 'btn', onclick: () => { if (add.value.trim()) bring({ add: add.value, mine: true }); } }, 'Add')))),
      host ? h('div', { class: 'row', style: 'margin-top:16px' }, daysUntil(n.when) <= 0 ? h('button', { class: 'btn pri', onclick: results }, icon('trophy'), n.results.length ? 'Change the winners' : 'Record the winners') : '', past ? '' : h('button', { class: 'btn quiet', onclick: () => go('night-edit-' + n.id) }, 'Edit'),
        h('button', { class: 'btn quiet danger', onclick: async () => { if (await confirmSheet('Cancel this game night?', past ? 'It comes off the list.' : 'It comes off everyone\'s list. Nobody gets a ping, so let them know.', past ? 'Delete' : 'Cancel it', true)) act({ op: 'del', id: n.id }, 'Done', 'night', () => night()); } }, past ? 'Delete' : 'Cancel it')) : '');
    async function rsvp(v) { try { await api('night', { op: 'rsvp', id: n.id, v }); toast(v === 'yes' ? 'See you there! 🎲' : 'Thanks for letting them know'); night(arg); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    async function bring(o) { try { const x = await api('night', { op: 'bring', id: n.id, ...o }); if (!x.ok) toast(x.reason === 'taken' ? 'Someone else has that' : 'Couldn\'t save that'); night(arg); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    function ics() { const d = n.when.replace(/[-:]/g, '') + '00'; const end = new Date(new Date(n.when).getTime() + 3 * 36e5); const e2 = `${end.getFullYear()}${String(end.getMonth() + 1).padStart(2, '0')}${String(end.getDate()).padStart(2, '0')}T${String(end.getHours()).padStart(2, '0')}${String(end.getMinutes()).padStart(2, '0')}00`;
      const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daycrest Play//EN', 'BEGIN:VEVENT', 'UID:' + n.id + '@daycrest-play', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + d, 'DTEND:' + e2, 'SUMMARY:Family game night', n.where ? 'LOCATION:' + n.where.replace(/[,;]/g, ' ') : '', n.games.length ? 'DESCRIPTION:Games: ' + n.games.join(' / ').replace(/[,;]/g, ' ') : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
      const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })), download: 'game-night.ics' }); document.body.append(a); a.click(); a.remove(); }
    function results() { const rows = h('div', {}); const gs = n.games.length ? n.games : ['Game 1'];
      const row = (g, w) => { const gi = h('input', { type: 'text', maxlength: 40, value: g, 'aria-label': 'Game' }); const ws = h('select', { 'aria-label': 'Winner' }, h('option', { value: '' }, 'Winner'), players().map(p => h('option', { value: p.id, selected: p.id === w }, p.name)));
        return h('div', { class: 'row resrow', style: 'flex-wrap:nowrap' }, gi, ws); };
      (n.results.length ? n.results : gs.map(g => ({ game: g, w: '' }))).forEach(x => rows.append(row(x.game, x.w)));
      openSheet('Winners', h('div', { class: 'kick' }, 'Game night'), h('div', { class: 'q' }, 'Who won?'), h('div', { class: 'small muted', style: 'margin-bottom:8px' }, 'Each win is 2 points on the family leaderboard.'), rows,
        h('button', { class: 'btn quiet sm', onclick: () => rows.append(row('', '')) }, '+ Another game'),
        h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { const res = [...rows.children].map(rw => ({ game: rw.children[0].value.trim(), w: rw.children[1].value })).filter(x => x.game && x.w);
          act({ op: 'result', id: n.id, results: res }, 'Winners saved 🏆', 'night', () => night(arg)); } }, 'Save'))); }
  }
  async function nightForm(id) {
    const tok = screen(id ? 'Edit game night' : 'Plan a game night', false, id ? 'night-' + id : 'night'); keyHandler = null; if (!linked()) { view.append(signInCard('Game night')); return; }
    let n = null; if (id) { const D = await loadInto(view, tok, 'night', () => nightForm(id)); if (!D) return; n = D.nights.upcoming.find(x => x.id === id); if (!n) { view.append(h('div', { class: 'card center muted' }, 'That game night isn\'t there any more.')); return; } }
    const nextSat = (() => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
    const dt = h('input', { type: 'date', value: n ? n.when.slice(0, 10) : nextSat, min: today() }), tm = h('input', { type: 'time', value: n ? n.when.slice(11) : '19:00' });
    const wh = h('input', { type: 'text', maxlength: 60, value: n ? n.where : '', placeholder: 'Our house' });
    const ho = h('select', {}, players().map(p => h('option', { value: p.id, selected: p.id === (n ? n.host : me().id) }, p.id === me().id ? `${p.name} (you)` : p.name)));
    const gm = h('textarea', { rows: 3, placeholder: 'Settlers of Catan\nSpoons\nDaycrest Trivia' }); gm.value = n ? n.games.join('\n') : '';
    const br = h('textarea', { rows: 3, placeholder: 'Pizza\nDessert\nDrinks' }); const nt = h('input', { type: 'text', maxlength: 200, value: n ? n.note : '', placeholder: 'Pajamas welcome' });
    const btn = h('button', { class: 'btn pri block', style: 'margin-top:16px', onclick: save }, id ? 'Save' : 'Invite the family');
    view.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:10px' }, h('div', { style: 'flex:1.4' }, ...field('Day', dt, 'nD')), h('div', { style: 'flex:1' }, ...field('Time', tm, 'nT'))),
      ...field('Where', wh, 'nW'), ...field('Host', ho, 'nH'), ...field('Games', gm, 'nG', '(one per line, optional)'), id ? '' : field('Bring list', br, 'nB', '(one per line, optional)'), ...field('Note', nt, 'nN', '(optional)'),
      id ? '' : h('div', { class: 'small muted', style: 'margin-top:10px' }, 'Everyone gets a ping asking if they\'re in.'), btn));
    async function save() { if (!dt.value || !tm.value) { toast('Pick the day and time'); return; } btn.disabled = true;
      try { const r = await api('night', { op: id ? 'edit' : 'add', id, when: dt.value + 'T' + tm.value, where: wh.value, host: ho.value, games: gm.value, bring: br.value, note: nt.value });
        if (!r.ok) { btn.disabled = false; toast(r.reason === 'past' ? 'Pick a day that hasn\'t happened yet' : 'Check the day and time'); return; } toast(id ? 'Saved' : 'Invites sent 🎲'); go('night-' + r.id); }
      catch (e) { btn.disabled = false; toast('Couldn\'t save: ' + e.message); } }
  }

  /* ---------------- the weekly family challenge ---------------- */
  async function challenge() {
    const tok = screen('Family challenge', false, 'fam'); keyHandler = null; if (!linked()) { view.append(signInCard('The family challenge')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:240px' })); view.append(box);
    const D = await loadInto(box, tok, 'challenge', challenge); if (!D) return; const C = D.challenge; const left = daysUntil(C.ends) - 1;
    const doneIds = Object.keys(C.done).filter(id => players().some(p => p.id === id)); const pct = Math.round(doneIds.length / Math.max(1, C.of) * 100);
    const out = [h('div', { class: 'card chal' }, h('div', { class: 'kick' }, 'This week\'s family challenge'), h('div', { class: 'chaltext' }, C.text),
      h('div', { class: 'small muted' }, (left <= 0 ? 'Ends tonight' : `${left + 1} days left`) + ' · 2 leaderboard points each'),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Family progress' }, h('i', { style: `width:${pct}%` })), h('div', { class: 'small', style: 'margin-top:6px' }, `${doneIds.length} of ${C.of} done`),
      C.mine ? h('div', { class: 'row', style: 'margin-top:12px' }, h('span', { class: 'pill go' }, icon('check'), 'You did it'), h('button', { class: 'btn quiet sm', onclick: () => act({ op: 'undo' }, 'Taken back', 'challenge', challenge) }, 'Undo'))
        : h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: did }, icon('check'), 'I did it'))];
    if (doneIds.length) out.push(h('div', { class: 'sect' }, 'Done so far'), h('div', { class: 'list' }, doneIds.map(id => h('div', { class: 'li' }, avatar(id), h('div', { class: 'lt' }, h('b', {}, who(id)), h('span', { class: 'small muted' }, ago(C.done[id].ts) + (C.done[id].note ? ` · "${C.done[id].note}"` : '')))))));
    out.push(h('div', { class: 'card game off famstreak' }, h('div', { class: 'gi gold' }, icon('fire')), h('div', { class: 'meta' }, h('b', {}, C.streak ? `${C.streak} week${C.streak === 1 ? '' : 's'} in a row` : 'Family streak'), h('div', { class: 'small muted' }, C.streak ? 'Weeks in a row the whole family did the challenge' : 'Get everyone to do it this week to start a family streak'))));
    if (ADMIN) { const t = h('textarea', { rows: 2, maxlength: 140, placeholder: 'Write your own challenge for the family' });
      out.push(h('div', { class: 'sect' }, 'For organizers'), h('div', { class: 'card' }, t, h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: () => { if (!t.value.trim()) { toast('Write the challenge first'); return; } act({ op: 'set', text: t.value }, 'Challenge changed', 'challenge', challenge); } }, 'Use mine'),
        h('button', { class: 'btn quiet', onclick: () => act({ op: 'set', next: true }, 'Picked another', 'challenge', challenge) }, 'Pick another'), C.custom ? h('button', { class: 'btn quiet', onclick: () => act({ op: 'set', reset: true }, 'Back to the usual one', 'challenge', challenge) }, 'Undo mine') : ''))); }
    if (C.past.length) out.push(h('div', { class: 'sect' }, 'Past challenges'), h('div', { class: 'list' }, C.past.map(x => h('div', { class: 'li' }, h('div', { class: 'lt' }, h('b', {}, x.text), h('span', { class: 'small muted' }, `Week of ${shortDay(x.week)} · ${x.done.length} of ${C.of} did it`)), x.done.length >= C.of ? h('span', { class: 'pill go' }, '🎉') : ''))));
    box.replaceChildren(...out);
    function did() { const n = h('input', { type: 'text', maxlength: 140, placeholder: 'Tell the family how it went (optional)' });
      openSheet('I did it', h('div', { class: 'kick' }, 'Family challenge'), h('div', { class: 'q' }, C.text), n, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => act({ op: 'done', note: n.value }, 'Nicely done! +2 points', 'challenge', challenge) }, 'Check in'))); }
  }

  /* ---------------- cards on the Family and Today tabs ---------------- */
  HOME.together.push(st => { if (!linked() || !st) return null; const F = st.fam;
    if (!F) return [gameCard({ ic: 'heart', tone: 'wine', title: 'Family life', sub: 'Prayer requests, recipes, game nights and more come with the next update', off: true })];
    const out = [];
    const w = F.photo.win; out.push(h('button', { class: 'card game', type: 'button', onclick: () => go('photos') }, w ? h('img', { class: 'gthumb', src: w.thumb, alt: '' }) : h('div', { class: 'gi blue' }, icon('camera')),
      h('div', { class: 'meta' }, h('b', {}, 'Photo of the week'), h('div', { class: 'small muted' }, w ? `${whose(w.by)}${w.cap ? ': ' + w.cap : ''}` : F.photo.n ? `${F.photo.n} photo${F.photo.n > 1 ? 's' : ''} this week` : 'Post a photo from your week')),
      !F.photo.posted ? h('span', { class: 'pill' }, 'Add yours') : icon('chev', 'chev')));
    const C = F.challenge; out.push(gameCard({ ic: 'flag', tone: 'gold', title: 'This week\'s challenge', sub: C.text, onclick: () => go('challenge'), status: C.mine ? pillDone(`${C.n}/${C.of}`) : h('span', { class: 'pill' }, `${C.n}/${C.of}`) }));
    const N = F.night; out.push(gameCard({ ic: 'dice', tone: 'wine', title: 'Game night', sub: N ? `${whenTxt(N.when)}${N.where ? ' · ' + N.where : ''} · ${N.yes} coming` : 'Plan a night of games together', onclick: () => go(N ? 'night-' + N.id : 'night'), status: N && !N.rsvp ? h('span', { class: 'pill turn' }, 'Are you in?') : null }));
    out.push(gameCard({ ic: 'pray', tone: 'blue', title: 'Prayer requests', sub: F.prayers.open ? `${F.prayers.open} open${F.prayers.mine ? ` · ${F.prayers.mine} you haven't prayed for yet` : ''}` : 'Share what the family can pray for', onclick: () => go('prayer') }));
    out.push(gameCard({ ic: 'book', tone: 'green', title: 'Recipe box', sub: F.recipes ? `${F.recipes} family recipe${F.recipes > 1 ? 's' : ''}` : 'Save the family\'s favourite recipes', onclick: () => go('recipes') }));
    return out; });
  HOME.yours.push(st => { const N = st && st.fam && st.fam.night; if (!linked() || !N || N.rsvp || daysUntil(N.when) > 14) return null;
    return gameCard({ ic: 'dice', tone: 'wine', title: 'Game night', sub: `${whenTxt(N.when)}${N.where ? ' · ' + N.where : ''}. Are you in?`, onclick: () => go('night-' + N.id), status: h('span', { class: 'pill turn' }, 'Answer') }); });

  Object.assign(routes, { prayer, dates, photos, recipes, recipe, night, challenge });
})();
