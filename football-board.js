/*
 * BetHouse — football-board.js
 * The props board's page script: nfl.html's, and since 2026-11-23
 * nba.html's (the name is older than the second sport).
 *
 * Three kinds of view -- anytime touchdown, a view per counting prop in
 * the model's stat table, spread and total -- over a model and its
 * constants. A league without touchdowns or game lines says so
 * (`td: false`, `games: false`) and gets the counting props alone; what
 * a prop is called, how its projection prints and whose games its pool
 * is made of come from the model's stat table, with football's words
 * where a row does not say. This was shared with the college page
 * until 2026-10-16: when it lived inline in nfl.html a second league's page
 * would have meant a second copy of three hundred lines that would drift
 * from the first (tasks/lessons.md, "two copies of the same rule will
 * disagree"). So the page supplies what is genuinely its own -- the model,
 * the data, the record, and the measured numbers it quotes -- and this renders.
 *
 *   BetHouseFootballBoard.mount({
 *     model:  window.BetHouseNFL,
 *     data:   window.BetHouseNFLData,   // written by fetch-<league>.mjs
 *     record: window.BETHOUSE_NFL_RECORD,
 *     league: "NFL",                    // the tagline
 *     fetcher: "fetch-nfl.mjs",
 *     copy: { ... }                     // the measured claims, per league
 *     // and for a league that is not football:
 *     td: false, games: false,          // no touchdown view, no game lines
 *     sport: "basketball",              // what a tracked prop says it is
 *     track: false,                     // no Track button (no live feed yet)
 *     slate: function (D) { ... }       // the tagline's "which slate" words
 *   });
 */
(function () {
  "use strict";

  function mount(cfg) {
    var N = cfg.model, D = cfg.data, C = cfg.copy || {}, P = window.BetHouseParlay, W = window.BetHouseWatchlist;
    /* A book's prop lines beside the board's own numbers (props.js, 2026-11-24): only where the page passes the file fetch-props.mjs wrote, and only while it is this week's. */
    var BK = cfg.props && window.BetHouseProps ? window.BetHouseProps : null;
    var bookFor=function(p,stat){ return BK ? BK.bookHtml(N,D,p,stat,cfg.props) : ''; };
    /* The one quote the site acts on for a player and prop (props.js bestQuote: the tracker's rule), or null without a fresh price. */
    var bookOf=function(p,stat){ if(!BK||typeof BK.bestQuote!=='function') return null; var o=BK.offersFor(cfg.props,D,p,stat); return o?BK.bestQuote(N,D,p,stat,o):null; };
    var B=window.BetHouseBets||null;
    var app = document.getElementById("app");
    if (!D || !D.players) {
      app.innerHTML = '<div class="empty"><div class="big">No board yet</div>' +
        '<div>It is rebuilt automatically; check back shortly.</div></div>';
      return;
    }
    /* The page, this script and the model are three files, cached for
       ten minutes each by the host, so a browser can hold a new page and
       an old model. Every function this script calls on the model has to
       exist, or the first keystroke fails silently (the search box did,
       2026-09-09). Say so instead. */
    var NEEDS = ['STATS','statEligible','statOppFactor','allowOf','scoreAnytimeTD','empiricalOver','availability','playerMatches',
      'statTotal','statOpportunity','ladder','lineFor','projectGame','pickGame','anchorGame','poolSize','poolReads','recentValues','recentHits','recentTdHits','recentDate','receivingOpportunity'];
    /* What the league has. A page that says it has no touchdown view or
       no game lines is not asked for the functions behind them; a page
       that does not say is football and is asked for all of it. */
    var HAS_TD = cfg.td !== false, HAS_GAMES = cfg.games !== false;
    var NOT_ASKED = (HAS_TD ? [] : ['scoreAnytimeTD','recentTdHits','receivingOpportunity']).concat(HAS_GAMES ? [] : ['projectGame','pickGame','anchorGame']);
    var missing = NEEDS.filter(function(k){ return NOT_ASKED.indexOf(k) < 0 && (typeof N[k] !== 'function' && k !== 'STATS' || (k === 'STATS' && !N.STATS)); });
    /* The same mix the other way: a fresh model with a data file from
       before the pools were levelled (2026-09-21) would price every prop
       off the whole pool -- the shape the ladder replay measured as wrong
       by size -- and look normal doing it. A flat pool is the tell. */
    var stalePools = Object.keys(D.pools||{}).some(function(k){ return Array.isArray(D.pools[k]); });
    /* ...and the other way again: a data file with packed pools (nba.js packPool, 2026-12-11) under a cached model from before them reads every pool as empty and would show projections with no chances. */
    var packedPools = typeof N.packPool !== 'function' && Object.keys(D.pools||{}).some(function(k){ return D.pools[k] && Array.isArray(D.pools[k].runs); });
    /* ...and an older page than script: the drawer's markup arrived with
       phase 2 (2026-09-29); without it a row click would go nowhere. */
    var stalePage = ['drawer','dbody','starseg','tray','tcards','dcompare','parlayseg','dhead','dbar'].some(function(id){ return !document.getElementById(id); });
    /* The data file's weighted totals (`w`) were computed at build time
       under the decays stamped in D.model. A model script with other
       decays would project off totals it did not weight and label them
       with its own percentage, so on a mismatch the totals are dropped
       and the board runs on the plain season lines until the next build. */
    /* ...and the role weights (2026-11-24), which the same totals carry. A file from before them has none stamped and no role in its totals, so a script with a role weight must not read it as its own. */
    var DECAYS=['yardDecay','rushDecay','rushrecDecay','passDecay','recsDecay','rushRole','passRole','recsRole','yardRole','rushrecRole'];
    /* A model that states its terms as one string (nba.js TERMS) is compared on that; football's on its decays. */
    var decayMismatch=typeof N.TERMS==='string'
      ? !!(D.model&&D.model.terms!=null&&String(D.model.terms)!==N.TERMS)
      /* A stamp with no role key is a file from before the role weight: its totals carry none, which is a role of 0. A stamp with no decay key is left alone, as before. */
      : !!(D.model&&DECAYS.some(function(k){ var have=D.model[k]!=null?Number(D.model[k]):(/Role$/.test(k)?0:null); return have!=null&&have!==Number(N.DEFAULTS[k]); }));
    if(decayMismatch) (D.players||[]).forEach(function(p){ if(p.w) delete p.w; });
    if (missing.length || stalePools || stalePage || packedPools) {
      app.innerHTML = '<div class="empty"><div class="big">Reload this page</div>' +
        '<div>Your browser has a '+(stalePools?'newer model than data file':packedPools?'newer data file than model script':stalePage?'newer script than page':'newer page than model script')+'. A hard refresh (Cmd/Ctrl+Shift+R) fixes it.</div></div>';
      return;
    }

    /* One view per counting prop, from the model's own stat table, so a
       stat the model gains is a view the page gains. */
    var STAT_IDS = Object.keys(N.STATS);
    var VIEWS = (HAS_TD?[{id:'td',label:'Anytime TD'}]:[]).concat(STAT_IDS.map(function(k){return {id:k,label:N.STATS[k].label};}))
      .concat(HAS_GAMES?[{id:'game',label:'Spread & total'}]:[]);
    /* What a count of a stat is called, how a projection of it prints
       and whose games its pool holds: the stat table's word, or
       football's where the row has none. */
    var unitOf=function(stat){ var st=N.STATS[stat]; return (st&&st.unit)||(stat==='recs'?'catches':'yards'); };
    var dpOf=function(stat){ var st=N.STATS[stat]; return st&&st.decimals!=null?st.decimals:0; };
    var fig=function(stat,v){ return dpOf(stat)?Number(v).toFixed(dpOf(stat)):String(Math.round(v)); };
    var BEFORE=C.before||'kickoff';
    /* With a book's prices on file a row sits at the book's line (2026-12-10): the line a reader can actually bet. Without them, at the projection as before. */
    var LINES = (BK?[{id:'book',label:'Book\'s line'}]:[]).concat([{id:0.7,label:'Low'},{id:1,label:'Projection'},{id:1.3,label:'High'}]);
    var multOf=function(){ return state.lineMult==='book'?1:state.lineMult; };
    var state = { view:HAS_TD?'td':STAT_IDS[0], lineMult:BK?'book':1, showAll:false, q:'', game:'',
      /* The parlay slip: what the suggester built, or why it could not;
         its controls stay behind one button until asked for. */
      candidates:[], slip:null, slipError:null, slipLegs:null, slipScope:'slate', slipGame:null, pin:null, parlayOpen:false,
      sort:BK?'gap':'proj', team:'', pos:'',
      /* Which kinds of leg the suggester may draw on: touchdowns, the counting props, the game lines. */
      kinds:{ td:true, props:true, game:true } };
    /* Which game each team plays this week, and whether it is still open. */
    var gameOf={}; (D.games||[]).forEach(function(g){ gameOf[g.home]=g; gameOf[g.away]=g; });
    /* A game under way or over: its rows are marked and sink to the bottom, since nothing on them can be bet any more. */
    var startedGame=function(team){ var g=gameOf[team]; return !!g&&(!!g.completed||Date.parse(g.date)<=Date.now()); };
    var whenOf=function(team){
      var g=gameOf[team]; if(!g) return '';
      if(g.completed) return 'Final';
      var t=Date.parse(g.date); if(!isFinite(t)) return '';
      if(t<=Date.now()) return 'Started';
      return new Date(t).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'});
    };
    var openGame=function(team){ var g=gameOf[team]; return g&&!g.completed&&Date.parse(g.date)>Date.now()?g:null; };
    /* Game script for the touchdown model: this team's projected points
       against the league's, from the same projection the game view prints.
       Read only when the model's tdScript is on; 1 without a game. */
    var scriptCache={};
    var scriptOf=function(team){
      if(scriptCache[team]!=null) return scriptCache[team];
      var g=gameOf[team], v=1;
      if(g&&D.ratings&&isFinite(D.ratings.league)&&D.ratings.league>0&&typeof N.projectGame==='function'){
        var pr=N.projectGame(D.ratings,g.home,g.away,{neutral:!!g.neutral,wind:g.wind,indoor:!!g.indoor});
        if(pr){ var pts=team===g.home?pr.homePts:pr.awayPts; if(isFinite(pts)&&pts>0) v=pts/D.ratings.league; }
      }
      scriptCache[team]=v; return v;
    };

    /* What the browser remembers: the stars and the tracks, through
       watchlist.js. The store can refuse (a private window); then nothing
       is kept and the board still works for the visit. (The typed prices
       lived here too until 2026-10-17, when the site stopped showing odds.) */
    var store=null; try{ store=(typeof window!=='undefined'&&window.localStorage)||null; }catch(e){ store=null; }
    /* The stars: the players on the watchlist, per league; and the compare
       tray, which lasts the visit. */
    var readWatch=function(){ if(!W||!store) return []; try{ return W.parseWatch(store.getItem(W.WATCH_KEY)); }catch(e){ return []; } };
    /* This league's stars over whatever the store held for it; the other
       board's stars, and anything another tab starred meanwhile, stay. */
    var saveWatch=function(){
      if(!W||!store) return;
      var mine=readWatch().filter(function(k){ return k.indexOf(cfg.league+'|')!==0; }).concat(state.watch);
      try{ store.setItem(W.WATCH_KEY,W.serialise(mine)); }catch(e){}
    };
    state.watch=readWatch().filter(function(k){ return k.indexOf(cfg.league+'|')===0; }); state.starOnly=false; state.compare=[];
    var watchKeyOf=function(p){ return W?W.watchKey({league:cfg.league,playerId:p.id}):null; };
    var isStarred=function(p){ return !!W&&W.has(state.watch,watchKeyOf(p)); };
    /* Tracked props for the live page: a rung on a player in a game,
       or his anytime touchdown. Read fresh and written whole on each
       press, so two boards in two tabs cannot drop each other's. */
    var readTracks=function(){ if(!W||!store||!W.parseTracks) return []; try{ return W.parseTracks(store.getItem(W.TRACK_KEY)); }catch(e){ return []; } };
    var trackFor=function(r,prop,rung){
      var g=gameOf[r.p.team]; if(!g) return null;
      return {league:cfg.league, sport:cfg.sport||'football', gameId:String(g.id), playerId:String(r.p.id), name:r.p.name, team:r.p.team, opp:r.p.opp||'', teamKey:teamKeyOf(r.p.team)||undefined, prop:prop, rung:prop==='td'?undefined:rung};
    };
    var trackBtn=function(r,prop,rung){
      /* A league the live page has no feed for offers no Track button: a tracked prop nothing can count is a card stuck at "scheduled". */
      if(cfg.track===false||!W||!W.trackKey) return '';
      var t=trackFor(r,prop,rung); if(!t) return '';
      var on=W.hasTrack(readTracks(),W.trackKey(t));
      var what=prop==='td'?'anytime TD':rung+'+';
      return '<p class="trackrow"><button type="button" class="track" data-track="'+esc(prop==='td'?'td':prop+'|'+rung)+'" aria-pressed="'+on+'">'+(on?'Tracking '+what+' ✓':'Track '+what)+'</button>'+
        (on?' <span class="pos">on <a href="bets.html">My bets</a></span>':'')+'</p>';
    };
    /* A bet at the book's line, from the card (2026-12-10): the row as props.js slate() would hand it over, so the bet logged here, the bet logged on Tonight and the pick on the record are one shape. */
    var slateRow=function(r,stat){ return {p:r.p, stat:stat, q:r.q, book:r.book, game:gameOf[r.p.team]}; };
    var STAKE_KEY='bethouse.stake.v1';
    var stakeNow=function(){ var v=NaN; try{ v=store?Number(store.getItem(STAKE_KEY)):NaN; }catch(e){} return isFinite(v)&&v>0?v:1; };
    var readBets=function(){ if(!B||!store) return []; try{ return B.parse(store.getItem(B.STORAGE_KEY)); }catch(e){ return []; } };
    var localDay=function(iso){ var d=new Date(iso); if(isNaN(d)) return ''; var two=function(n){ return String(n).padStart(2,'0'); }; return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate()); };
    var betFor=function(r,stat){
      if(!B||!BK||!r.q||!gameOf[r.p.team]||startedGame(r.p.team)) return null;
      return B.single(BK.legOf(cfg.league,N,slateRow(r,stat)), localDay(gameOf[r.p.team].date), {stake:stakeNow()});
    };
    var bookTrackFor=function(r,stat){
      if(cfg.track===false||!BK||!W||!W.trackKey||!r.q||!gameOf[r.p.team]) return null;
      return Object.assign(BK.trackOf(cfg.league,cfg.sport||'football',slateRow(r,stat)),{teamKey:teamKeyOf(r.p.team)||undefined});
    };
    /* Log bet and Track at the book's line; '' with no price on file or once the game has started. */
    var bookBtns=function(r,stat){
      if(!r.q||!BK||startedGame(r.p.team)) return '';
      var h='', b=betFor(r,stat), t=bookTrackFor(r,stat);
      if(b){ var on=B.has(readBets(),b.key); h+='<button type="button" class="logbet" data-logbet="'+esc(stat)+'" aria-pressed="'+on+'">'+(on?'Logged ✓':'Log bet')+'</button> '; }
      if(t){ var on2=W.hasTrack(readTracks(),W.trackKey(t)); h+='<button type="button" class="track" data-trackbook="'+esc(stat)+'" aria-pressed="'+on2+'">'+(on2?'Tracking ✓':'Track')+'</button>'; }
      if(!h) return '';
      return '<p class="trackrow">'+h+' <span class="pos">'+esc(BK.betLabel(N,stat,r.q.side,r.q.line))+' at '+esc(BK.BOOKS[r.book]||r.book)+' '+BK.priceText(r.q.price)+' · kept on <a href="bets.html">My bets</a></span></p>';
    };
    var toggleBookBet=function(stat,track){
      var d=state.drawer; if(!d) return;
      var i=findRow(d.id); if(i<0) return;
      var r=app.__rows[i];
      if(track){ var t=bookTrackFor(r,stat); if(!t) return; var list=W.toggleTrack(readTracks(),t); if(store){ try{ store.setItem(W.TRACK_KEY,W.serialise(list)); }catch(e){} } }
      else { var b=betFor(r,stat); if(!b) return; var held=readBets(); if(store){ try{ store.setItem(B.STORAGE_KEY,B.serialise(B.has(held,b.key)?B.remove(held,b.key):B.add(held,b))); }catch(e){} } }
      renderDrawer();
    };
    /* The card's first band when a book has a line: the bet in a book's words, the price, our chance at that line and the gap. */
    var shownOf=function(q){ var s=BK&&BK.shownChance?BK.shownChance(q,cfg.league):null; return s!=null&&isFinite(s)?s:q.site; };
    var bookBand=function(r,stat){
      var q=r.q; if(!q||!BK) return '';
      return band('head book',esc(BK.betLabel(N,stat,q.side,q.line)),pct(shownOf(q),0),'gap <b>'+(q.gap>=0?'+':'−')+Math.abs(q.gap).toFixed(1)+'</b> · book '+pct(q.fair,0)+(q.oneSided?'*':''),esc(BK.BOOKS[r.book]||r.book)+' '+BK.priceText(q.price)+' · hit chance (model '+pct(q.site,0)+')');
    };
    var toggleTrack=function(spec){
      var d=state.drawer; if(!d||!W||!W.toggleTrack) return;
      var i=findRow(d.id); if(i<0) return;
      var r=app.__rows[i], parts=String(spec).split('|'), prop=parts[0], rung=parts[1]!=null?Number(parts[1]):undefined;
      var t=trackFor(r,prop,rung); if(!t) return;
      var list=W.toggleTrack(readTracks(),t);
      if(store){ try{ store.setItem(W.TRACK_KEY,W.serialise(list)); }catch(e){} }
      renderDrawer();
    };
    var toggleStar=function(key,btn){
      if(!W) return;
      state.watch=W.toggle(state.watch,key); saveWatch();
      var on=W.has(state.watch,key);
      /* The button changes in place, so a keyboard user keeps his place;
         only Starred only, whose row set just changed, re-renders. */
      if(btn&&btn.setAttribute){ btn.setAttribute('aria-pressed',String(on)); btn.textContent=on?'★':'☆'; }
      if(state.starOnly) render(); else renderTray();
    };
    var starBtn=function(p){
      if(!W) return '';
      var on=isStarred(p);
      return '<button type="button" class="star" data-star="'+esc(watchKeyOf(p))+'" aria-pressed="'+on+'" aria-label="'+(on?'Unstar ':'Star ')+esc(p.name)+'">'+(on?'★':'☆')+'</button>';
    };
    /* The ledger's parts: the matchup cell, the caps column heads over
       the thick-thin rule, and the class that names the view's column
       set (board.css sets --cols per view). */
    /* The matchup, and under it how the projection compares with his own
       per-game rate: the boost ratio the sort uses, as a pill past ten
       percent either way, grey between, and nothing without a rate. */
    /* One rule for "above his rate": ten percent either side, on the
       rounded percent, so the row's pill and the card's band agree. */
    var rateClass=function(ratio){ var d=Math.round((ratio-1)*100); return d>=10?'up':d<=-10?'down':'steady'; };
    var ratePill=function(ratio){
      if(ratio==null||!isFinite(ratio)) return '';
      var d=Math.round((ratio-1)*100), cls=rateClass(ratio);
      if(cls==='up') return '<span class="pill up">+'+d+'% vs rate</span>';
      if(cls==='down') return '<span class="pill down">'+d+'% vs rate</span>';
      return '<span class="pill">steady</span>';
    };
    /* A player's photo and a team's mark, from faces.js; without it a
       row keeps its empty disc so the grid does not move. */
    var F=window.BetHouseFaces||null;
    var teamKeyOf=function(team){ return F?F.teamKey(cfg.league,team):null; };
    /* A team's colour (teams.js), only ever a background or a border: the
       hero's tint and the tray card's left edge. '' without the module. */
    var TC=window.BetHouseTeams||null;
    var tintOf=function(team){ return TC?TC.tint(cfg.league,teamKeyOf(team)):''; };
    /* The forecast at kickoff, as the fetcher wrote it on the game (A4):
       a fact for the panel, and it says it is a forecast, since the build
       is up to a day old. A venue with a roof (ESPN's flag; fixed or
       retractable, the feed does not say which) gets no forecast and the
       word "roof", not a claim about whether it was open. The model's
       wind term is at 0 (nfl.js windK, the table in the README), so the
       number moves nothing. */
    var weatherOf=function(g){
      if(!g) return '';
      if(g.indoor) return 'roof';
      var parts=[];
      if(g.wind!=null&&isFinite(g.wind)) parts.push('wind '+Math.round(g.wind)+' mph');
      if(g.temp!=null&&isFinite(g.temp)) parts.push(Math.round(g.temp)+'°F');
      return parts.length?'forecast '+parts.join(' · '):'';
    };
    var edgeOf=function(team){ return (TC&&TC.paint(cfg.league,teamKeyOf(team)))||''; };
    var mark=function(team,px){ return F?F.mark(cfg.league,teamKeyOf(team),px):''; };
    var face=function(p,px){ return F?F.face(cfg.league,p&&p.id,px):'<span class="face"></span>'; };
    /* Under the name: who he plays and when (or that it has started), then the rate pill. On every width, so a phone shows it too. */
    var mtch=function(p,ratio){
      var when=whenOf(p.team), st=startedGame(p.team);
      return '<span class="mtch">'+mark(p.team)+esc(p.team)+(p.opp?' vs '+mark(p.opp)+esc(p.opp):'')+(when?' · '+(st?'<b class="started">'+esc(when)+'</b>':esc(when)):'')+(ratio!==undefined&&ratio!==null?' '+ratePill(ratio):'')+'</span>';
    };
    /* The three cells a book's line adds to a row: the line and price, our chance at that line beside the book's, and the gap. A row with no price on file says so and shows the model's own line. */
    var bkShort=function(b){ return (BK&&BK.BOOK_SHORT&&BK.BOOK_SHORT[b])||b; };
    var bookCells=function(r,td){
      var q=r.q;
      if(!q) return '<span class="bkc none">'+(td?'<b>—</b>':'<b>o '+esc(r.line)+'</b>')+'<small>'+(td?'no price':'our line')+'</small></span>'+
        '<span class="be">'+pct(r.chance,0)+'<small>'+(td?'to score':'over')+'</small></span><span class="gapc none">—</span>';
      var side=td?(q.side==='over'?'Yes':'No'):(q.side==='over'?'o':'u')+' '+esc(q.line);
      return '<span class="bkc"><b>'+side+'</b><small>'+esc(bkShort(r.book))+' '+BK.priceText(q.price)+'</small></span>'+
        '<span class="be">'+pct(shownOf(q),0)+'<small>book '+pct(q.fair,0)+(q.oneSided?'*':'')+'</small></span>'+
        '<span class="gapc'+(q.gap<BK.MIN_GAP?' none':q.gap<BK.PICK_GAP?' test':'')+'">'+(q.gap>=0?'+':'−')+Math.abs(q.gap).toFixed(1)+'</span>';
    };
    /* The chips (chips.js): each a measured number past a threshold that
       lives there. A row wears up to three under the name; the card's
       overview wears them all with their notes. The red-zone share's
       denominator is the touches logged for every priced player on his
       team in the data file (not the team's true total, which the file
       does not carry); the chip's note says so. Without chips.js, no
       chips. */
    var CH=window.BetHouseChips||null;
    var teamRz={};
    (D.players||[]).forEach(function(p){ if(p.rz&&p.team) teamRz[p.team]=(teamRz[p.team]||0)+(Number(p.rz.c)||0)+(Number(p.rz.t)||0); });
    var chipsOf=function(p,oppFactor,what){
      if(!CH) return [];
      return CH.forPlayer(p,{teamRz:teamRz[p.team]||0, team:p.team, oppFactor:p.opp&&oppFactor!=null?oppFactor:null, opp:p.opp, what:what});
    };
    /* chips.js hands over plain data; every field of it is escaped here. */
    var chipHtml=function(c){ return '<span class="chip'+(c.dir?' '+esc(c.dir):'')+'">'+esc(c.label)+(c.value?' '+esc(c.value):'')+'</span>'; };
    var rowChips=function(list){ var r=CH?CH.row(list):[]; return r.length?'<span class="chips">'+r.map(chipHtml).join('')+'</span>':''; };
    /* The overview's "how he gets there": every chip with its note, and
       one measured sentence from the game log. `sentence` is markup the
       caller built from numbers; the chips are data and are escaped. */
    var howHtml=function(list,sentence){
      if(!list.length&&!sentence) return '';
      return '<div class="how"><h4 class="muhead">How he gets there</h4>'+
        (sentence?'<p class="verdict">'+sentence+'</p>':'')+
        (list.length?'<ul class="hows">'+list.map(function(c){ return '<li>'+chipHtml(c)+'<span>'+esc(c.note)+'</span></li>'; }).join('')+'</ul>':'')+
        '</div>';
    };
    var thead=function(cols){ return '<div class="thead">'+cols.map(function(c){ return '<span'+(c.r?' class="r'+(c.cls?' '+c.cls:'')+'"':c.cls?' class="'+c.cls+'"':'')+'>'+c.t+'</span>'; }).join('')+'</div>'; };
    var gameClass=function(view){ return 'game v-'+view+(view==='game'?' nostar':''); };
    var posTag=function(p){ return p.pos?'<span class="pos">'+esc(p.pos)+'</span>':''; };

    /* The card's parts. A cell is a caps label, a mono value and a short
       note; a band is one line across the drawer with a label on the
       left and a figure on the right. Both take text the caller has
       already escaped where it came from data. */
    /* A cell's value takes a class only where it reports a delta the model
       computed (B6): `up`/`down` by the number's direction. A factor of one
       stays plain. */
    var cells=function(list){
      return '<dl class="dcells">'+list.filter(Boolean).map(function(c){
        /* The label and the class are literals today; escaped so that stays true whoever adds a cell. The value and note are markup the caller escaped at the source. */
        return '<div class="dcell"><dt>'+esc(c.l)+'</dt><dd><b'+(c.c?' class="'+esc(c.c)+'"':'')+'>'+c.v+'</b>'+(c.n?'<span>'+c.n+'</span>':'')+'</dd></div>';
      }).join('')+'</dl>';
    };
    /* The direction class for a measured delta past a cut (the factors use
       the two-percent cut the notes use for "about average"; the regression
       the printed figures, so two that print alike are not coloured apart). */
    var dirOf=function(delta,cut){ var c=cut==null?0:cut; return delta>c?'up':delta<-c?'down':''; };
    var band=function(cls,label,fig,side,sub){
      return '<div class="dband '+cls+'"><div class="bl"><small>'+label+'</small>'+(sub?'<span>'+sub+'</span>':'')+'</div>'+
        '<div class="br">'+(fig!=null?'<b class="fig">'+fig+'</b>':'')+(side?'<span>'+side+'</span>':'')+'</div></div>';
    };
    /* The receipt: this player's own facts, recorded before kickoff at
       this build and graded once the game is final, with a link to the
       record page. The record's aggregate for the prop (how many calls,
       predicted, actual) lives on that page, not on every card: it is
       the model's honesty, not his story. */
    /* The build time, as the tile prints it: HH:MM UTC, only when the
       stamp really is UTC. */
    var builtUTC=function(){ var g=String(D.generated||''); return /Z$/.test(g)?esc(g.slice(11,16))+' UTC':''; };
    /* The record page's section is #nfl (record.html). */
    var RECORD_ANCHOR={'NFL':'nfl'};
    var recordHref=function(){ return 'record.html#'+esc(RECORD_ANCHOR[cfg.league]||String(cfg.league||'').toLowerCase().replace(/[^a-z]+/g,'')); };
    var receiptBand=function(prop,r){
      var R=cfg.record, pr=R&&R.props&&R.props[prop];
      if(!pr||!isFinite(pr.n)||!pr.n) return '';
      /* "Recorded before kickoff" (or the league's word for it) is a claim about this build and this game. */
      var g=r&&r.p&&gameOf[r.p.team];
      if(!g||!(Date.parse(D.generated)<Date.parse(g.date))) return '';
      var built=builtUTC();
      return band('receipt','Recorded before '+esc(BEFORE), null,
        (built?'built '+built+' · ':'')+'graded once the game is final',
        '<a href="'+recordHref()+'">how this prop has graded →</a>');
    };
    /* Why: the terms that moved his number, as sentences, at most three.
       The arithmetic tab has every term; this is the two or three a
       reader needs to see why he is where he is on the board. The items
       are markup the caller built: numbers, code constants, and names
       already passed through esc(). */
    var whyBand=function(items){
      /* At most three sentences (DESIGN.md): the callers put his line first and the movers in order of size, so what drops is the smallest. */
      var list=items.filter(Boolean).slice(0,3);
      if(!list.length) return '';
      return '<div class="dband why"><div class="bl"><small>Why</small><ul class="dwhy">'+list.map(function(s){ return '<li>'+s+'</li>'; }).join('')+'</ul></div></div>';
    };
    /* A factor against the league, in words, when it moved the number by
       five percent or more; '' when it is about average. `who` is markup
       the caller has escaped; `more` and `fewer` are literal clauses. */
    var factorWhy=function(who,f,more,fewer){
      var d=Math.round((f-1)*100);
      if(Math.abs(d)<5) return '';
      return who+' <b>'+(d>0?'+':'−')+Math.abs(d)+'%</b>: '+(d>0?more:fewer);
    };
    /* His projection against his own rate: the ratio the row's pill and
       the boost sort use, said in words with the difference beside it. */
    var rateBand=function(ratio,own,delta,unit,rateDp){
      if(ratio==null||!isFinite(ratio)) return '';
      var cls=rateClass(ratio), d=Math.round((ratio-1)*100);
      var words=cls==='up'?'Above his rate':cls==='down'?'Below his rate':'Steady';
      var dp=unit==='TD'?2:unit==='catches'?1:(rateDp||0);
      return band('rate '+cls,'vs his own rate',words,(delta>=0?'+':'−')+Math.abs(delta).toFixed(dp)+' '+unit+' ('+(d>=0?'+':'−')+Math.abs(d)+'%)','own rate '+own);
    };
    /* How his games were weighted before the shrink, in the drawer's words: the decay, the role weight on his last few games, both or neither. Only when the data file carries the weighted total it describes. */
    var weightedWhy=function(ST,p,stat){
      if(!(p.w&&p.w[stat]!=null)) return '';
      var decay=Number(N.DEFAULTS[ST.decayKey]), role=ST.roleKey?Number(N.DEFAULTS[ST.roleKey]):0, last=Number(N.DEFAULTS.roleGames)||0, parts=[];
      if(role>0&&last>0) parts.push('his last '+last+' games counted '+(1+role)+' times over');
      if(decay<1) parts.push((parts.length?'and ':'his recent games weighted up (')+(parts.length?'every game losing ':'')+Math.round((1-decay)*100)+'% a game of age'+(parts.length?'':')'));
      return parts.length?parts.join(' ')+', then ':'';
    };
    var actRow=function(inner){ return inner?'<div class="dact">'+inner+'</div>':''; };
    /* The featured strip (B4): the five highest chances on the view, each
       with what the record hit at that chance. The record's bands are the
       tracker's calibration table (10-point bands with 15+ graded calls of
       this prop), so every sentence is measured: "at 60–70% the record hit
       64% of 120". A chance the record has not reached 15 calls at says
       so, rather than dropping the row and showing the sixth-highest as
       the top; without a record there is no strip. Not the model's picks:
       its top five and the record's word on them. */
    var bandFor=function(prop,p){
      var R=cfg.record, pr=R&&R.props&&R.props[prop], bands=pr&&pr.bands;
      if(!bands||!bands.length) return null;
      var x=Math.min(100*p,99.999); // a chance of exactly 100% belongs to the top band
      for(var i=0;i<bands.length;i++){ var b=bands[i]; if(x>=Number(b.lo)&&x<Number(b.lo)+10) return b; }
      return null;
    };
    var featuredHtml=function(rows,prop,chanceOf,word){
      if(!cfg.record) return '';
      var pr=cfg.record.props&&cfg.record.props[prop];
      if(!pr||!isFinite(pr.n)||!pr.n) return '';
      var top=rows.slice().sort(function(a,b){ return chanceOf(b)-chanceOf(a); }).slice(0,5);
      if(!top.length) return '';
      var cards=top.map(function(r){
        /* The band is chosen on the rounded chance the card prints, so "60%" never sits beside "at 50–60%". */
        var p=Math.round(100*chanceOf(r))/100, b=bandFor(prop,p), lo=Math.min(90,Math.floor(100*p/10)*10);
        return '<button type="button" class="fcard" data-fid="'+esc(r.p.id)+'" aria-haspopup="dialog">'+face(r.p,32)+
          '<span class="fwho">'+esc(r.p.name)+'<small>'+esc(r.p.team)+(r.p.opp?' vs '+esc(r.p.opp):'')+'</small></span>'+
          '<span class="fnum">'+pct(p,0)+'<small>'+esc(word)+'</small></span>'+
          '<span class="frec">'+(b?'at '+Number(b.lo)+'–'+(Number(b.lo)+10)+'% the record hit <b>'+Number(b.actual).toFixed(0)+'%</b> of '+Number(b.n).toLocaleString('en-US')
            :'the record has under 15 graded calls at '+lo+'–'+(lo+10)+'% yet')+'</span></button>';
      }).join('');
      return '<div class="featured"><div class="fhead"><h3>Highest chances</h3><span>the highest on this view, each with what the record hit at that chance</span></div><div class="fcards">'+cards+'</div></div>';
    };
    var statusCells=function(p){
      var out=[];
      if(p.movedFrom) out.push({l:'Team',v:esc(p.team),n:'every number here is from his '+esc(p.movedFrom)+' games; a new offence can change his role'});
      if(p.status&&N.availability(p.status)!=='ok') out.push({l:'Status',v:esc(p.status),n:(p.injury?esc(p.injury)+' · ':'')+(C.statusNote||'listed Questionable, about 6 in 10 play; a bet on a player who does not is void, not lost')});
      return out;
    };
    /* The model's rank: his place in the whole ranked field, stamped
       before the board cuts the list to what it shows. */
    var stampRanks=function(rows){ rows.forEach(function(r,k){ r.rank=k+1; r.field=rows.length; }); return rows; };
    var rankOf=function(r){ return '#'+(r.rank||r.i+1)+' of '+(r.field||(app.__rows||[]).length||1); };

    /* Which rows show: ruled out never, then the search box, the team and
       the position. One gate for every player view. */
    var keep=function(p){
      /* A player whose team has no game on this slate (a bye) has nothing to bet: off every view, as the consistency page already had it. */
      return available(p)&&!!gameOf[p.team]&&find(p)&&(!state.team||p.team===state.team)&&(!state.game||String(gameOf[p.team].id)===state.game)&&(!state.pos||p.pos===state.pos)&&(!state.starOnly||isStarred(p));
    };
    /* Ranking. Projection is the board's own order. Boost is projection
       over his own per-game rate, two numbers the panel already prints, so
       a re-ordering and never a price; no rate (a player yet to score)
       sorts last. */
    function sortRows(rows,by){
      var proj=function(a,b){ return by.proj(b)-by.proj(a); };
      /* By gap: the rows a book has priced, biggest gap first, then the rest by projection. */
      if(state.sort==='gap') rows.sort(function(a,b){
        if(!!a.q!==!!b.q) return a.q?-1:1;
        if(a.q&&b.q&&a.q.gap!==b.q.gap) return b.q.gap-a.q.gap;
        return proj(a,b); });
      else if(state.sort==='boost') rows.sort(function(a,b){
        var xa=by.boost(a), xb=by.boost(b);
        if(xa!=null&&xb!=null&&xa!==xb) return xb-xa;
        if(xa!=null&&xb==null) return -1; if(xa==null&&xb!=null) return 1;
        return proj(a,b); });
      else rows.sort(proj);
      /* Whatever the order, a game that has started goes last (the sort is stable). */
      rows.sort(function(a,b){ return (startedGame(a.p.team)?1:0)-(startedGame(b.p.team)?1:0); });
    }
    /* Twenty rows is a board; eighty is a spreadsheet. The rest are one tap away. */
    var SHOW=20, MAX=80;
    var trim=function(rows){
      var n=(state.showAll||state.q)?MAX:SHOW, kept=rows.slice(0,n);
      /* A deep link to a player under the cap keeps his row on the board. */
      if(state.pin){ var extra=rows.slice(n).filter(function(r){ return r.p&&String(r.p.id)===state.pin; }); kept=kept.concat(extra); }
      return { rows:kept, hidden:Math.min(rows.length,MAX)-Math.min(rows.length,n) };
    };
    /* The search box filters the props views by name, team or opponent
       (nfl.js playerMatches). The game view has no players to find. */
    var find=function(p){ return N.playerMatches(state.q,p); };
    var nothing=function(){ return state.q ? '<div class="empty">No player matches <b>'+esc(state.q)+'</b> on this view.</div>' : ''; };
    var moreBtn=function(hidden){ return hidden>0 ? '<button class="more" type="button" data-more>Show '+hidden+' more</button>' : ''; };

    var pct=function(x,d){return (100*x).toFixed(d==null?1:d)+'%';};
    var sgn=function(n){return n>0?'+'+n:String(n);};
    var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
    var el=function(t,c,txt){var e=document.createElement(t); if(c)e.className=c; if(txt!=null)e.textContent=txt; return e;};

    /* What the model calls receiving opportunity, in words. */
    var oppWord = N.DEFAULTS.receivingStat === 'recs' ? 'receptions' : 'targets';
    var oppUnit = N.DEFAULTS.receivingStat === 'recs' ? 'reception' : 'target';
    var seasons = (D.statsSeasons || []).join('–');

    function seg(host,items,cur,pick){
      host.innerHTML='';
      items.forEach(function(it){
        var b=el('button',null,it.label); b.type='button';
        b.setAttribute('aria-pressed',String(it.id===cur));
        b.addEventListener('click',function(){pick(it.id);});
        host.appendChild(b);
      });
    }

    var usagePool = D.usagePool && D.usagePool.length ? D.usagePool : null;
    /* A pool is a flat list of ratios in an older data file and {exp, ratio}
       sorted by expectation in a newer one, so how many games it holds is
       the model's question, not this file's (nfl.js poolSize). */
    var poolFor=function(stat){ var p=D.pools&&D.pools[stat]; return p&&N.poolSize(p)?p:null; };

    /* Team codes come from the schedule now. They used to be recovered by
       searching each abbreviation inside the full team name, which dropped
       six of sixteen games ("San Francisco 49ers" contains no "SF") and
       misattributed two more ("Arizona Cardinals" contains "CAR"). */
    /* The vacated share the fetcher wrote on the row (teammates ruled out): the two ratios the model takes, undefined when none. */
    var vacR=function(p){ return p.vac?p.vac.r:undefined; }, vacC=function(p){ return p.vac?p.vac.c:undefined; };
    var vacNames=function(p){ var o=p.vac&&p.vac.o||[]; if(!o.length) return 'a teammate'; var shown=o.slice(0,2).map(esc).join(', '); return o.length>2?shown+' and '+(o.length-2)+' more':shown; };
    var vacHis=function(p){ return p.vac&&p.vac.o&&p.vac.o.length>1?'their':'his'; };
    /* A vacated share is said only past the two-percent cut every factor uses: a hair over one is not a mover. */
    var vacMoved=function(f){ return f!=null&&f>=1.02; };
    /* The model's own lookup, which refuses a non-positive allowance, so the note never prints one. */
    var allowFor=function(team,stat){ return N.allowOf(D.teamFactors,team,stat); };
    var oppFactorFor=function(team){
      var f=D.teamFactors[team];
      return f&&isFinite(f.def)?f.def:1;
    };

    /* A player ruled out is not shown: his props are void at every book.
       Questionable is shown and flagged. One rule, the model's, shared
       with the tracker. */
    var available=function(p){ return N.availability(p.status)!=='out'; };
    var qTag=function(p){ return N.availability(p.status)==='questionable' ? '<span class="tag q" title="'+esc(C.qTitle||'Listed Questionable')+'">'+esc(C.qLabel||'Q')+'</span>' : ''; };

    /* One player's touchdown row, or null. The board's rows and the
       compare tray's cards come from the same function. */
    function tdRow(p){
      var tf=(D.teamFactors[p.team]||{}).off||1;
      // The opponent's defence, the same term the backtest used.
      var of=p.opp?oppFactorFor(p.opp):1;
      var s=N.scoreAnytimeTD(p,{teamFactor:tf, oppFactor:of, usagePool:usagePool, scriptFactor:scriptOf(p.team), vacRec:vacR(p), vacRush:vacC(p)});
      if(!s) return null;
      var b=bookOf(p,'td');
      return {p:p,s:s,chance:s.prob,q:b?b.q:null,book:b?b.book:null,chips:chipsOf(p,s.oppFactor,'touchdowns')};
    }
    function renderTD(){
      var rows=[];
      (D.players||[]).forEach(function(p){
        if(!keep(p)) return;
        var r=tdRow(p); if(r) rows.push(r);
      });
      sortRows(rows,{proj:function(r){return r.s.prob;}, boost:function(r){return r.s.observedRate>0?r.s.lambda/r.s.observedRate:null;}});
      stampRanks(rows);
      var featured=featuredHtml(rows,'td',function(r){ return r.s.prob; },'to score');
      var t=trim(rows); rows=t.rows;

      var html=slipHtml()+featured+'<div class="'+gameClass('td')+'"><div class="ghead"><h2 class="gtitle">Most likely to score</h2>'+
        '<div class="gmeta">'+rows.length+' players · '+(BK?'the book\'s price, our chance at it and the gap':'the chance to score, nothing priced')+'</div></div>'+
        thead([{t:'Rk',cls:'rk'},{t:''},{t:'Player'},{t:'To score',r:1,cls:'pj'},{t:'Book',r:1},{t:'Ours',r:1},{t:'Gap',r:1},{t:''}]);
      rows.forEach(function(r,i){
        r.i=i;
        html+='<div class="rowline'+(startedGame(r.p.team)?' gone':'')+'"><button class="row" aria-haspopup="dialog" data-i="'+i+'">'+
          '<span class="slot">'+(i+1)+'</span>'+face(r.p)+
          '<span class="who">'+esc(r.p.name)+posTag(r.p)+qTag(r.p)+mtch(r.p,r.s.observedRate>0?r.s.lambda/r.s.observedRate:null)+rowChips(r.chips)+'</span>'+
          '<span class="be pj">'+pct(r.s.prob,0)+'</span>'+bookCells(r,true)+
          '<span class="caret">›</span></button>'+starBtn(r.p)+'</div>';
      });
      app.innerHTML=html+(rows.length?'':nothing())+moreBtn(t.hidden)+'</div>';
      app.__rows=rows; app.__ladder=null;
      /* The card's bands: the chance; why, in at most
         three sentences; the projection against his own scoring rate;
         the receipt. */
      app.__bands=function(r){
        var s=r.s, opp=r.p.opp;
        /* Plain per-game counts, like the rate beside them; the decay-weighted
           workload the model used is in the arithmetic tab, labelled. */
        var line='<b>'+s.observedRate.toFixed(2)+'</b> TD a game on <b>'+((Number(r.p.carries)||0)/r.p.games).toFixed(1)+'</b> carries and <b>'+(N.receivingOpportunity(r.p)/r.p.games).toFixed(1)+'</b> '+oppWord+' over <b>'+r.p.games+'</b> games';
        /* The bigger mover first. */
        var terms=[
          {f:opp?s.oppFactor:1, t:opp?factorWhy(esc(opp)+' defence',s.oppFactor,'gives up more touchdowns than average','gives up fewer touchdowns than average'):''},
          {f:s.teamFactor, t:factorWhy(esc(r.p.team)+' offence',s.teamFactor,'scores more than the league','scores less than the league')},
          /* The vacated share, by what it did to his workload rate as a whole; only when a strength moved it. */
          {f:s.vacFactor||1, t:vacMoved(s.vacFactor)?factorWhy(vacNames(r.p)+' out',s.vacFactor,vacHis(r.p)+' share of the '+(s.vacRec>=s.vacRush?oppWord:'carries')+' goes to those still in',''):''}
        ].filter(function(x){ return x.t; }).sort(function(a,b){ return Math.abs(b.f-1)-Math.abs(a.f-1); }).map(function(x){ return x.t; });
        return bookBand(r,'td')+band('head','Chance to score',pct(r.s.prob),'',r.s.usageAveraged?'averaged over real week-to-week workload swings':'')+
          whyBand([line].concat(terms))+
          rateBand(r.s.observedRate>0?r.s.lambda/r.s.observedRate:null, r.s.observedRate.toFixed(3)+' a game', r.s.lambda-r.s.observedRate, 'TD')+
          receiptBand('td',r);
      };
      /* The overview: the Track row, then how he gets there. */
      app.__over=function(r){
        var rec=r.p.recent, scored=rec&&rec.length?N.recentTdHits(rec):null;
        return actRow(bookBtns(r,'td')||trackBtn(r,'td'))+
          howHtml(r.chips, scored!=null?'Scored in <b>'+scored+'</b> of his last <b>'+rec.length+'</b> games.':'');
      };
      app.__detail=function(r){
        return cells([
          {l:'Matchup',v:esc(r.p.team)+(r.p.opp?' vs '+esc(r.p.opp):''),n:r.p.opp?'':'no opponent scheduled'},
          {l:'Position',v:esc(r.p.pos||'—')},
          {l:'Model rank',v:rankOf(r),n:'by chance to score'},
          {l:'Workload',v:r.s.perGameCarries.toFixed(1)+' · '+r.s.perGameReceiving.toFixed(1),n:'carries and '+oppWord+' a game over '+r.p.games+' games'+(r.s.weighted?', recent games weighted up':'')},
          {l:'From workload',v:r.s.usageRate.toFixed(3),n:'touchdowns a game: '+N.DEFAULTS.tdPerCarry+' per carry, '+N.DEFAULTS.tdPerTarget+' per '+oppUnit+', measured'+(vacMoved(r.s.vacFactor)?', the workload scaled up by the share below':'')},
          vacMoved(r.s.vacFactor)?{l:'Teammates out',v:'×'+r.s.vacFactor.toFixed(2),n:vacNames(r.p)+'; '+vacHis(r.p)+' share of the '+oppWord+' and carries to those still in, in proportion, at the measured strength: it multiplies the workload rate above, not the expected touchdowns',c:dirOf(r.s.vacFactor-1,0.02)}:null,
          {l:'His own rate',v:r.s.observedRate.toFixed(3),n:'a game, the plain count; kept '+pct(r.s.shrink,0)+' of it, the rest is workload'},
          {l:'Offence',v:'×'+r.s.teamFactor.toFixed(2),n:'his team against the league',c:dirOf(r.s.teamFactor-1,0.02)},
          {l:'Opponent',v:r.p.opp?esc(r.p.opp)+' ×'+r.s.oppFactor.toFixed(2):'—',n:r.p.opp?(r.s.oppFactor>1.02?'gives up more touchdowns than average':r.s.oppFactor<0.98?'gives up fewer than average':'about average'):'no opponent scheduled',c:r.p.opp?dirOf(r.s.oppFactor-1,0.02):''},
          {l:'Expected TDs',v:r.s.lambda.toFixed(3),n:'pulled '+Math.round((1-N.DEFAULTS.tdShrink)*100)+'% toward the league average, which stops the top of the board running hot'},
          {l:'Games',v:String(r.p.games),n:'in the window'}
        ].concat(statusCells(r.p)))+bookFor(r.p,'td');
      };
    }

    /* One player's counting-prop row at the line setting in force, or null. */
    function statRow(stat,p,pool){
      // The one gate, shared with the tracker: see nfl.js statEligible.
      /* `home` is whether he is at home, where the data file says (the NBA's); a model with no home term ignores it. */
      var y=N.statEligible(stat,p,null,{oppFactor:allowFor(p.opp,stat), vacRec:vacR(p), vacRush:vacC(p), home:p.home});
      if(!y) return null;
      /* At the book's line when the view asks for it and a fresh price is on file; at the model's own otherwise. A whole-number line is the over of the next half (props.js siteChance, the same rule). */
      var b=bookOf(p,stat), atBook=state.lineMult==='book'&&!!b;
      var line=atBook?b.q.line:N.lineFor(y.exp,multOf());
      var over=N.empiricalOver(y.exp,Number.isInteger(line)?line+0.5:line,pool);
      if(over==null) return null;
      /* The defence chip only where the opponent is in this number, and
         then the factor the model applied (the allowance at the stat's
         strength), so the chip means the same thing on every view. */
      var strength=N.DEFAULTS[N.STATS[stat].oppShrinkKey];
      return {p:p,exp:y.exp,base:y.base,oppFactor:y.oppFactor,vacFactor:y.vacFactor,line:line,over:over,chance:over,q:b?b.q:null,book:b?b.book:null,atBook:atBook,
        chips:chipsOf(p,strength?y.oppFactor:null,N.STATS[stat].label.toLowerCase())};
    }
    function renderStat(stat){
      var ST=N.STATS[stat], pool=poolFor(stat), unit=' '+unitOf(stat), f1=function(v){ return fig(stat,v); };
      var rows=[];
      (D.players||[]).forEach(function(p){
        if(!keep(p)) return;
        var r=statRow(stat,p,pool); if(r) rows.push(r);
      });
      sortRows(rows,{proj:function(r){return r.exp;}, boost:function(r){ var avg=N.statTotal(stat,r.p)/r.p.games; return avg>0?r.exp/avg:null; }});
      stampRanks(rows);
      /* No strip on a counting prop: at the projection line every over is a
         coin flip (the five "highest" are ties), at Low or High the record
         has no band there (the tracker grades only the projection line),
         and either way the strip would answer a different line than the
         one on screen. The touchdown view is the one with a ranking. */
      var t=trim(rows); rows=t.rows;
      var strength=N.DEFAULTS[ST.oppShrinkKey], word=ST.label.toLowerCase();
      /* Whose real games the pool is made of. The board gains a view the
         moment the model gains a stat, so this says the new one too. */
      var poolWord=ST.who||(stat==='passyds'?'quarterbacks':stat==='rushyds'?'backs':stat==='rushrec'?'backs and receivers':'receivers');
      /* The matchup badge the row used to carry (soft or tough, 7% either
         side) is the defence chip now, its threshold in chips.js. */
      /* At the projection line every player's over is near a coin flip,
         so that column is dimmed and the projection carries the row. Low and
         High are where the chances separate. */
      var atProj=state.lineMult===1, priced=rows.filter(function(r){ return r.q; }).length;
      var html=slipHtml()+'<div class="'+gameClass('stat')+'"><div class="ghead"><h2 class="gtitle">'+esc(ST.label)+'</h2>'+
        '<div class="gmeta">'+rows.length+' players · '+(state.lineMult==='book'
          ? priced+' with a book\'s line · our chance at that line, and the gap to the book\'s'
          : atProj
          ? 'at his own line every player is near a coin flip, so pick Low or High to see the chances move'
          : 'the chance of the over at the line shown')+'</div></div>'+
        thead([{t:'Rk',cls:'rk'},{t:''},{t:'Player'},{t:'Proj',r:1,cls:'pj'},{t:'Book',r:1},{t:'Ours',r:1},{t:'Gap',r:1},{t:''}]);
      rows.forEach(function(r,i){
        r.i=i;
        html+='<div class="rowline'+(startedGame(r.p.team)?' gone':'')+'"><button class="row" aria-haspopup="dialog" data-i="'+i+'">'+
          '<span class="slot">'+(i+1)+'</span>'+face(r.p)+
          '<span class="who">'+esc(r.p.name)+posTag(r.p)+qTag(r.p)+mtch(r.p,(function(){ var avg=N.statTotal(stat,r.p)/r.p.games; return avg>0?r.exp/avg:null; })())+rowChips(r.chips)+'</span>'+
          '<span class="be pj">'+f1(r.exp)+'<small>'+esc(unitOf(stat))+'</small></span>'+
          /* At the book's line the three cells are the book's; at Low, Projection or High they are the model's line and its over. */
          (r.atBook||state.lineMult==='book'?bookCells(r,false):'<span class="bkc none"><b>o '+esc(r.line)+'</b><small>our line</small></span><span class="be'+(atProj?' dim':'')+'">'+pct(r.over,0)+'<small>over</small></span><span class="gapc none">—</span>')+
          '<span class="caret">›</span></button>'+starBtn(r.p)+'</div>';
      });
      /* A stat the model has and this data file has no pool for: the view
         arrived with the model, the pool arrives with the next build. Say
         which, rather than showing an empty panel with no explanation. */
      /* A slate with no games is said, not shown as a bare heading. */
      var empty=pool?(nothing()||(!(D.games||[]).length?'<div class="empty"><div class="big">No games on this slate</div><div>The board fills when the next one is posted.</div></div>':'')):'<div class="empty"><div class="big">No pool yet</div>'+
        '<div>Pricing '+esc(word)+' needs a pool of comparable real games, which arrives with the next rebuild of the board.</div></div>';
      app.innerHTML=html+(rows.length?'':empty)+moreBtn(t.hidden)+'</div>';
      app.__rows=rows;
      /* The alternate lines: every rung of the model's ladder, read off
         the same pool the row is. The drawer's ladder tab renders them. */
      /* The book's own line is a rung too: over 25.5 is 26+, read off the same games, so the card never shows two chances that look like one line. */
      app.__ladder=function(r){
        var rungs=N.ladder(stat,r.exp,pool).slice();
        if(r.q){
          var at=Math.floor(r.q.line)+1, have=rungs.filter(function(g){ return g.at===at; })[0];
          if(have) have.book=r.q.line;
          else { var pr=N.empiricalOver(r.exp,at-0.5,pool); if(pr!=null&&isFinite(pr)){ rungs.push({at:at,line:at-0.5,prob:pr,book:r.q.line}); rungs.sort(function(a,b){ return a.at-b.at; }); } }
        }
        return rungs;
      };
      /* The panel: the decision first, in two lines, then the alternate
         lines, then the arithmetic in words a bettor already uses. The
         constants behind each step are in nfl.js and the README; they do
         not belong here. */
      var oppWordFor = ST.opportunityWord || (ST.opportunity==='receiving' ? oppWord : ST.opportunity==='carries' ? 'carries'
        : ST.opportunity==='touches' ? 'touches' : 'attempts');
      var oppsOf=function(p){ return (stat==='recs' && N.DEFAULTS.receivingStat==='recs') ? null : N.statOpportunity(stat,p); };
      /* How many of his recent games cleared the line in force. */
      var hitsOf=function(r){ var rec=r.p.recent; if(!rec||!rec.length) return null; return {hits:N.recentHits(stat,rec,Math.ceil(r.line)), n:rec.length}; };
      /* The card's bands: the projection with the line and its chance;
         why, in at most three sentences; the projection
         against his own average; the receipt. */
      app.__bands=function(r){
        var games=r.p.games, avg=N.statTotal(stat,r.p)/games, opps=oppsOf(r.p), allow=allowFor(r.p.opp,stat), hit=hitsOf(r);
        var line='Averages <b>'+f1(avg)+'</b>'+esc(unit)+' a game'+(opps!=null?' on <b>'+(opps/games).toFixed(1)+'</b> '+oppWordFor:'')+' over <b>'+games+'</b> games';
        /* The applied factor, as the chip: the allowance at the stat's strength. */
        var at=strength&&strength<1?' at '+(strength===0.5?'half':Math.round(strength*100)+'%')+' strength':'';
        var oppWhy=r.p.opp&&strength&&allow?factorWhy(esc(r.p.opp)+' defence',r.oppFactor,'gives up more '+word+' than average'+at+', which adds <b>'+f1(Math.abs(r.exp-r.base))+'</b>','gives up fewer '+word+' than average'+at+', which takes off <b>'+f1(Math.abs(r.exp-r.base))+'</b>'):'';
        var under=!!(r.atBook&&r.q&&r.q.side==='under');
        var hitWhy=hit?(under?'Stayed under <b>'+r.line+'</b> in <b>'+(hit.n-hit.hits)+'</b> of his last <b>'+hit.n+'</b> games':'Cleared <b>'+Math.ceil(r.line)+'+</b> in <b>'+hit.hits+'</b> of his last <b>'+hit.n+'</b> games'):'';
        /* The vacated share, when the prop's strength moved the number: what it added, on top of the opponent. */
        var vacWhy=vacMoved(r.vacFactor)?factorWhy(vacNames(r.p)+' out',r.vacFactor,vacHis(r.p)+' share of the '+(N.STATS[stat].vac==='rush'?'carries':oppWordFor)+' goes to those still in, which adds <b>'+f1(Math.abs(r.exp-r.base*r.oppFactor))+'</b>',''):'';
        var movers=[{f:r.oppFactor||1,t:oppWhy},{f:r.vacFactor||1,t:vacWhy}].filter(function(x){ return x.t; }).sort(function(a,b){ return Math.abs(b.f-1)-Math.abs(a.f-1); }).map(function(x){ return x.t; });
        /* One chance a line: with the book's band above, the projection band says only the projection. */
        return bookBand(r,stat)+band('head','Projected '+word,f1(r.exp),r.atBook?'':'over '+r.line+' hits '+pct(r.over,0),'')+
          whyBand([line].concat(movers).concat([hitWhy]))+
          rateBand(avg>0?r.exp/avg:null, f1(avg)+esc(unit)+' a game', r.exp-avg, unitOf(stat), dpOf(stat))+
          receiptBand(stat,r);
      };
      /* The overview always has a sentence, so a board without the usage
         feed does not open on a bare Track button. */
      app.__over=function(r){
        var hit=hitsOf(r), under=!!(r.atBook&&r.q&&r.q.side==='under');
        var lineSentence=hit?(under?'Stayed under <b>'+r.line+'</b> in <b>'+(hit.n-hit.hits)+'</b> of his last <b>'+hit.n+'</b> games.':'Cleared <b>'+Math.ceil(r.line)+'+</b> in <b>'+hit.hits+'</b> of his last <b>'+hit.n+'</b> games.'):'No game log on file for him yet.';
        return actRow(bookBtns(r,stat))+howHtml(r.chips, lineSentence);
      };
      app.__detail=function(r){
        var games=r.p.games, avg=N.statTotal(stat,r.p)/games;
        var opps = oppsOf(r.p);
        var allow=allowFor(r.p.opp,stat);
        /* Why the opponent is out of THIS prop is a measured claim and a
           different one per stat and per league, so it is the note above
           the board (copy.noteStat) that says it, once. */
        var oppCell=!r.p.opp?{l:'Opponent',v:'—',n:'no opponent placed yet'}
          /* The applied factor, the number the chip and the why band carry, with the raw allowance and the strength in the note: one figure for the opponent on every surface. */
          :strength&&allow?(function(){ var d=Math.round((r.oppFactor-1)*100), a=Math.round((allow-1)*100), delta=r.exp-r.base;
              return {l:'Opponent',v:esc(r.p.opp)+' '+(d>=0?'+':'')+d+'%',n:'gives up '+Math.abs(a)+'% '+(a>=0?'more':'fewer')+' '+word+' than average'+(strength<1?', applied at '+(strength===0.5?'half':Math.round(strength*100)+'%')+' strength':'')+', which '+(delta>=0?'adds':'takes off')+' '+f1(Math.abs(delta)),c:dirOf(r.oppFactor-1,0.02)}; })()
          :{l:'Opponent',v:esc(r.p.opp),n:'not in this number'};
        /* How many games this player's over was actually read off: the
           whole pool in an older data file, the stat's share of the games
           nearest his projection in a levelled one. */
        var used=N.poolReads(pool,r.exp).length, held=N.poolSize(pool);
        return cells([
          {l:'Projection',v:f1(r.exp),n:esc(unit.trim())+' this game'},
          (r.atBook&&r.q&&r.q.side==='under'?{l:'Under the line',v:pct(shownOf(r.q),0),n:'u'+r.line+' · model '+pct(r.q.site,0)}:(r.atBook&&r.q?{l:'Over the line',v:pct(shownOf(r.q),0),n:'o'+r.line+' · model '+pct(r.q.site,0)}:{l:'Over the line',v:pct(r.over,0),n:'o'+r.line})),
          {l:'Model rank',v:rankOf(r),n:'by projection'},
          {l:'Season average',v:f1(avg),n:esc(unit.trim())+' a game over '+games+' games, every game alike'},
          opps!=null?{l:'Opportunities',v:(opps/games).toFixed(1),n:oppWordFor+' a game over '+games+' games'}:null,
          /* The shrink toward the prior, and the recent-form weight when the model applies one: with it on, a rising line regresses UP. */
          Math.abs(r.base-avg)>=(dpOf(stat)?0.05:0.5)?{l:'Regressed to',v:f1(r.base),c:dirOf(Number(f1(r.base))-Number(f1(avg))),n:weightedWhy(ST,r.p,stat)+'part of the way toward an ordinary player\'s '+N.DEFAULTS[ST.priorKey]+(games<10?'; few games, so a long way':'')}:null,
          oppCell,
          vacMoved(r.vacFactor)?{l:'Teammates out',v:'×'+r.vacFactor.toFixed(2),n:vacNames(r.p)+'; '+vacHis(r.p)+' share of the work to those still in, in proportion, at the measured strength, which adds '+f1(Math.abs(r.exp-r.base*r.oppFactor)),c:dirOf(r.vacFactor-1,0.02)}:null,
          {l:'Read off',v:used.toLocaleString('en-US'),n:'real games by '+poolWord+(used<held?' whose own projection was nearest his':' against their own projections')},
          {l:'Games',v:String(games),n:'in the window'}
        ].concat(statusCells(r.p)))+bookFor(r.p,stat);
      };
    }

    var sideName=function(g,k,prop){
      if(prop==='total') return (k.side==='over'?'o':'u')+k.line;
      var team = k.side==='home'?g.home:g.away;
      if(prop==='ml') return team+' ML';
      var pts = k.side==='home'?k.line:-k.line;
      return team+' '+(pts>0?'+':'')+pts;
    };
    /* "−3 → −3.5": where the line stood when this site first saw the game
       and where it is. A number that has not moved is printed once. The
       opener is our own first build's (fetch-football.mjs firstSeen), not
       the feed's undated "open", which in 2026 predates the week. */
    var fmtLine=function(v,plain){ return plain?String(v):((v>0?'+':'')+v); };
    var moveStr=function(open,now,plain){
      if(now==null) return '—';
      if(open==null||!isFinite(open)||open===now) return fmtLine(now,plain);
      return fmtLine(open,plain)+' → '+fmtLine(now,plain);
    };

    /* ---- the matchup panel ----
     *
     * tendencies-data.js, written by tendencies.mjs out of nflverse
     * play-by-play: how each offence plays, what each defence gives up,
     * and where the two meet. nfl.html loads it, and everything here is
     * guarded on the file being there rather than on which league this is.
     *
     * It is DESCRIPTIVE. The replay that would say whether any of it
     * belongs in a projection is not run, so no number here reaches one
     * and the panel's last line says so.
     *
     * The ranks, the two thresholds and the family table come from
     * tendencies-core.js, the same copy the builder and the teams page
     * use; nothing is re-typed here. Without that script the panel does
     * not render, like without the data file.
     */
    var TCORE=window.BetHouseTendencyCore||null;
    var TEND=(function(t){
      return TCORE&&t&&t.current&&t.current.off&&t.current.def&&t.current.league?t:null;
    })(window.BetHouseTendencies);
    /* Where a team stands among the league on one metric, ties sharing a
       place (tendencies-core rank). Solved once per metric, not once per
       game, because every game asks for the same dozen. */
    var rankCache={};
    var rankIn=function(side,key,hi){
      var ck=side+'|'+key+'|'+(hi?1:0);
      if(!rankCache[ck]) rankCache[ck]=TCORE.rank(TEND.current[side],key,{higherIsBetter:!!hi});
      return rankCache[ck];
    };
    var ord=function(n){ var s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
    var rk=function(side,key,team,hi){ var r=rankIn(side,key,hi)[team]; return r?'<span class="rk">'+ord(r)+'</span>':''; };
    var shareOf=function(v){ return v==null?'—':Math.round(v*100)+'%'; };
    var epaOf=function(v){ return v==null?'—':(v>=0?'+':'-')+Math.abs(v).toFixed(2); };
    var pts=function(v){ return (v>=0?'+':'-')+Math.abs(v).toFixed(1); };
    /* One offence against the defence it faces. '' when either side is
       not in the file, so a game of two unprofiled teams shows nothing
       rather than a row of dashes. */
    function matchupSide(offTeam,defTeam){
      var off=TEND.current.off[offTeam], def=TEND.current.def[defTeam], lg=TEND.current.league;
      if(!off||!def) return '';
      var h='<div class="muside"><div class="mutitle">'+esc(offTeam)+' offence vs '+esc(defTeam)+' defence</div>';
      /* Plays a game is this season's raw count, not a blended rate, so a
         team yet to snap the ball has none rather than zero. */
      h+='<div class="mline">'+(off.playsPerGame!=null?'<b>'+Math.round(off.playsPerGame)+'</b> plays a game '+rk('off','playsPerGame',offTeam,true)+' · ':'')+
        'pass <b>'+shareOf(off.passRate)+'</b> '+rk('off','passRate',offTeam,true)+
        (off.proe!=null?' ('+pts(off.proe)+' over expected)':'')+
        ' · deep <b>'+shareOf(off.deepRate)+'</b> '+rk('off','deepRate',offTeam,true)+
        ' · inside run <b>'+shareOf(off.insideRunShare)+'</b> '+rk('off','insideRunShare',offTeam,true)+
        ' · play action <b>'+shareOf(off.playActionRate)+'</b> '+rk('off','playActionRate',offTeam,true)+
        ' · motion <b>'+shareOf(off.motionRate)+'</b> '+rk('off','motionRate',offTeam,true)+'</div>';
      /* The defence's ranks run the other way: 1st is the stingiest. */
      h+='<div class="mline">'+esc(defTeam)+' allows <b>'+epaOf(def.epaPerPlay)+'</b> points added a play '+rk('def','epaPerPlay',defTeam,false)+
        ' · pass <b>'+epaOf(def.epaPerPass)+'</b> '+rk('def','epaPerPass',defTeam,false)+
        ' · rush <b>'+epaOf(def.epaPerRush)+'</b> '+rk('def','epaPerRush',defTeam,false)+
        ' · blitzes <b>'+shareOf(def.blitzRate)+'</b> '+rk('def','blitzRate',defTeam,true)+
        ' · sees <b>'+shareOf(def.passRate)+'</b> pass '+rk('def','passRate',defTeam,true)+'</div>';
      /* What works against this defence: the families it gives up most,
         relative to the league, with this offence's own appetite beside
         each (tendencies-core matchup: lean is the offence's share over
         the league's, edge the EPA the defence allows over the league's,
         the note names the tags). Positive EPA allowed is the offence's
         gain, so softest is first and every number in the row reads from
         the offence's side. The blitz is the defence's call and gets no
         leans-in/avoids tag. */
      var fams=TCORE.matchup(off,def,lg).filter(function(e){ return e.offShare!=null||e.defAllowed!=null; });
      if(!fams.length) return h+'</div>';
      fams.sort(function(a,b){ return (b.edge==null?-Infinity:b.edge)-(a.edge==null?-Infinity:a.edge); });
      h+='<div class="mfam"><span class="fh">what works</span><span class="fh fv">'+esc(defTeam)+' allows</span>'+
        '<span class="fh fv">'+esc(offTeam)+' uses</span>';
      fams.forEach(function(e){
        /* The tags from the numbers against the core's thresholds, not from its note string. */
        var tags='';
        if(e.edge!=null&&e.edge>=TCORE.SOFT_EPA) tags+='<span class="tag soft">soft</span>';
        else if(e.edge!=null&&e.edge<=-TCORE.SOFT_EPA) tags+='<span class="tag tough">stout</span>';
        if(e.lean!=null&&e.lean>=TCORE.LEAN_SHARE) tags+='<span class="tag lean">leans in</span>';
        else if(e.lean!=null&&e.lean<=-TCORE.LEAN_SHARE) tags+='<span class="tag lean">avoids</span>';
        /* The unit ("of throws") belongs to the family, not to the number,
           and it is the one string long enough to wrap an 84px column and
           set the row height off the length of a word. It goes in the
           flexible first column, where wrapping costs nothing. */
        var unit=e.unit+(e.defsCall?', the defence\'s call':'');
        h+='<span class="fn">'+esc(e.family)+tags+'<small>'+esc(unit)+'</small></span>'+
          '<span class="fv">'+epaOf(e.defAllowed)+'<small>lg '+epaOf(e.defAllowedLeague)+'</small></span>'+
          '<span class="fv">'+shareOf(e.offShare)+'<small>'+(e.defsCall?esc(defTeam)+' blitzes · ':'')+'lg '+shareOf(e.offShareLeague)+'</small></span>';
      });
      return h+'</div></div>';
    }
    /* Both directions of one game, or '' when the file has neither side. */
    /* The cheat sheets for a game (NFL: the data file carries `defence`
       and `offence`, sheet-page.js renders them): every top-five line
       for both sides, tagged D or O, under the matchup panel. Nothing
       without the sheets or the module. */
    function cheatHtml(r){
      var SP=window.BetHouseSheetPage||null;
      /* Guarded on shape, like TCORE: a stale cached module must not take the drawer down. */
      if(!SP||typeof SP.listHtml!=='function'||!r.g||!(D.defence||D.offence)) return '';
      var list=SP.listHtml(D.defence||null,D.offence||null,r.g);
      if(!list||!list.html) return '';
      /* The field, when the two sheets agree on it; a line ranked among fewer says so itself. */
      var fd=D.defence&&D.defence.field, fo=D.offence&&D.offence.field, field=fd&&fo?(fd===fo?fd:null):(fd||fo||null);
      var thr=(D.defence&&D.defence.through)||(D.offence&&D.offence.through)||null;
      return '<div class="mu cheat"><h4 class="muhead">Cheat sheet</h4>'+list.html+
        '<p class="mufoot">What each side has allowed (<b>D</b>) or done (<b>O</b>) most this season'+(thr&&thr.week?' through week '+esc(thr.week):'')+', the top five'+(field?' of '+esc(field):'')+
        '; turnovers, takeaways and a defence\'s sacks rank from the fewest; <b>1g</b> marks a line from a single game, and a line ranked among fewer says of how many. '+
        'A place to look, not a price on its own: the model already prices a defence through its fitted allowances (full strength on the touchdown chance and the game line, half on rushing and passing yards) and an offence through its touchdown rate and rating. <a href="teams.html#games">Every game →</a></p></div>';
    }
    function matchupHtml(r){
      if(!TEND) return '';
      var body=matchupSide(r.a,r.h)+matchupSide(r.h,r.a);
      if(!body) return '';
      var w=TEND.through&&TEND.through.week;
      /* The board is week W; play-by-play through W-1 is current. Older than that and the panel says so. */
      var behind=TEND.through&&D.week!=null&&(Number(TEND.through.season)!==Number(D.season)||Number(TEND.through.week)<Number(D.week)-1);
      return '<div class="mu"><h4 class="muhead">Matchup</h4>'+body+
        '<p class="mufoot">Play-by-play'+(w?' through week '+Number(w)+(behind?' — <b>behind this board</b>, the last build failed or has not run':''):'')+' (nflverse); each rate regressed toward last season by '+
        Number(TEND.K||0)+' games. Descriptive: nothing here is in a price yet. <a href="teams.html">Every team →</a></p></div>';
    }

    function renderGames(){
      var html=slipHtml()+'<div class="banner"><h3>Read this before betting a side</h3>'+C.gameBanner+'</div>';
      var rows=[];
      (D.games||[]).forEach(function(g){
        if(!g.home||!g.away) return;
        var pr=N.projectGame(D.ratings,g.home,g.away,{neutral:!!g.neutral,wind:g.wind,indoor:!!g.indoor});
        if(!pr) return;
        var pick=g.line?N.pickGame(pr,g.line):null;
        /* The row shows the likelier of the spread and total sides: the
           model's chance that its side covers, no price behind it (the
           site stopped showing odds on 2026-10-17). The moneyline is
           deliberately NOT a candidate: the replay says the model's win
           probabilities are worse than the market's, and a flat model
           makes every underdog look like value. It is in the detail, with
           the replay's verdict beside it. */
        var best=null;
        if(pick){
          ['spread','total'].forEach(function(prop){
            var k=pick[prop]; if(!k) return;
            if(!best||k.prob>best.k.prob) best={prop:prop,k:k};
          });
        }
        rows.push({g:g,h:g.home,a:g.away,pr:pr,pick:pick,best:best});
      });
      /* Kickoff order, unnumbered (2026-12-10). The projection is the line
         moved a tenth of the way to the model, so every chance here sits
         within a couple of points of 50% and an order by chance was an
         order by noise. Array.prototype.sort is stable, so games at one
         kickoff keep the schedule's order. */
      rows.sort(function(x,y){ return String(x.g.date).localeCompare(String(y.g.date)); });
      /* A side whose printed chance is 52% or under is a coin flip and is
         said to be one: side and chance stay, dimmed, without the headline. */
      var flip=function(k){ return Math.round(k.prob*100)<=52; };
      var lined=rows.filter(function(r){return r.best;}).length;
      html+='<div class="'+gameClass('game')+'"><div class="ghead"><h2 class="gtitle">Week '+D.week+'</h2>'+
        '<div class="gmeta">'+rows.length+' games · '+(lined?lined+' with a line, in kickoff order · the side and its chance to cover, never a price · 52% or under is a coin flip':'in kickoff order · no lines yet')+
        (D.linesFetched?' · lines as of '+esc(String(D.linesFetched).slice(0,16).replace('T',' '))+' UTC':'')+'</div></div>'+
        thead([{t:'',cls:'rk'},{t:''},{t:'Matchup'},{t:lined?'Side':'Projection',r:1},{t:lined?'Chance':'Total',r:1},{t:''}]);
      rows.forEach(function(r,i){
        var m=r.pr.margin;
        html+='<button class="row" aria-haspopup="dialog" data-i="'+i+'">'+
          '<span class="slot"></span>'+
          '<span class="face pair">'+mark(r.a,20)+mark(r.h,20)+'</span>'+
          '<span class="who">'+esc(r.a)+(r.g.neutral?' vs ':' at ')+esc(r.h)+
            '<span class="pos">'+(r.g.line
              ? esc(r.h)+' '+moveStr(r.g.line.open&&r.g.line.open.spread,r.g.line.spread)+' · o/u '+moveStr(r.g.line.open&&r.g.line.open.total,r.g.line.total,true)+
                (r.g.line.book?' · '+esc(r.g.line.book):'')
              : esc(String(r.g.name||'')))+(r.g.neutral?' · neutral site':'')+'</span></span>'+
          /* With a line: the likelier side and its chance to cover, or
             the same two dimmed and called a coin flip. Without one: the
             projection, as before. Number on top, label as the block
             sublabel under it. */
          (r.best
            ? '<span class="prob pick'+(flip(r.best.k)?' dim':'')+'">'+esc(sideName(r.g,r.best.k,r.best.prop))+'<small>'+(flip(r.best.k)?'coin flip':r.best.prop==='total'?'total':'spread')+'</small></span>'+
              '<span class="be'+(flip(r.best.k)?' dim':'')+'">'+pct(r.best.k.prob,0)+'<small>to cover</small></span>'
            : '<span class="prob">-'+Math.abs(m).toFixed(1)+'<small>'+esc(m>=0?r.h:r.a)+'</small></span>'+
              '<span class="be">'+r.pr.total.toFixed(1)+'<small>total</small></span>')+
          '<span class="caret">›</span></button>';
      });
      app.innerHTML=html+'</div>';
      app.__rows=rows; app.__ladder=null; app.__bands=null; app.__over=null;
      app.__detail=function(r){
        /* The game's preview page (2026-10-21): the ratings, the matchup, the sheet and the consistency on one page. First, as the Track row is on a player. */
        var t=r.g&&r.g.id!=null&&r.g.id!==''?actRow('<a class="open" href="game.html?id='+esc(encodeURIComponent(String(r.g.id)))+'">Game preview: ratings, matchup, cheat sheet, consistency →</a>'):'';
        t+='<table>';
        /* The line leads and the model nudges it (2026-11-24). With a
           line the projection row is nfl.js anchorGame's and the model's
           own numbers get a row that says whose they are; without one
           the model's projection is the only one there is. */
        var an=r.g.line?N.anchorGame(r.pr,r.g.line):null;
        if(an&&!an.spreadAnchored) an=null; // a total alone anchors no margin
        var projRow=function(label,x,tail){
          return '<tr><td>'+label+'</td><td><b>'+esc(r.h)+' '+x.homePts.toFixed(1)+
            '</b> — <b>'+esc(r.a)+' '+x.awayPts.toFixed(1)+'</b> · margin <b>'+(x.margin>=0?'+':'')+x.margin.toFixed(1)+
            '</b> to the home side'+(r.g.neutral?' (neutral site, no home field)':'')+' · total <b>'+x.total.toFixed(1)+'</b>'+(tail||'')+'</td></tr>';
        };
        if(!an) t+=projRow('projection',r.pr,'<br><span style="color:var(--muted)">The model\'s own ratings. Once a spread is posted it becomes the projection and the model only nudges it.</span>');
        if(r.g.line){
          var L=r.g.line;
          if(L.open&&isFinite(L.open.spread)){
            var mv=L.spread-L.open.spread, tmv=(L.open.total!=null&&L.total!=null)?L.total-L.open.total:0;
            var seen=L.open.seen&&isFinite(Date.parse(L.open.seen))?' on '+esc(new Date(L.open.seen).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})):'';
            t+='<tr><td>movement</td><td>'+(mv===0?'spread unmoved since this board first saw it'+seen:
              'spread moved <b>'+Math.abs(mv)+'</b> toward <b>'+esc(mv<0?r.h:r.a)+'</b> since this board first saw it'+seen+' at '+fmtLine(L.open.spread))+
              (tmv?'; total moved <b>'+(tmv>0?'up':'down')+' '+Math.abs(tmv)+'</b> from '+L.open.total:'')+'</td></tr>';
          }
          /* The line itself, never its price: the spread and the total
             are the market's numbers, the odds beside them are not shown. */
          t+='<tr><td>market</td><td>'+(Number.isFinite(L.spread)?esc(r.h)+' <b>'+(L.spread>0?'+':'')+L.spread+'</b>':'no spread')+
            ' · '+(Number.isFinite(L.total)?'total <b>'+L.total+'</b>':'no total')+
            (L.book?' · '+esc(L.book):'')+'</td></tr>';
          if(an){
            t+=projRow('projection',an,'<br><span style="color:var(--muted)">the line moved '+Math.round(100*(1-N.DEFAULTS.marketWeight))+'% of the way to the model</span>');
            t+=projRow('model alone',r.pr,'<br><span style="color:var(--muted)">Its own ratings, recent games weighted more. In the replay its disagreement with the closing line was worth nothing.</span>');
          }
          var line=function(label,k,prop){
            if(!k){ t+='<tr><td>'+label+'</td><td>no line</td></tr>'; return; }
            t+='<tr><td>'+label+'</td><td><b>'+esc(sideName(r.g,k,prop))+'</b>'+
              ' — '+(prop==='ml'?'the line, nudged':'model')+' <b>'+pct(k.prob)+'</b>'+
              (k.edge!=null?', <b>'+k.edge.toFixed(1)+'</b> points from the line':'')+
              (prop!=='ml'&&flip(k)?' · a coin flip':'')+'</td></tr>';
          };
          var pk=r.pick||{};
          line('spread',pk.spread,'spread');
          line('total',pk.total,'total');
          line('moneyline',pk.ml,'ml');
          if(pk.ml&&C.mlVerdict) t+='<tr><td></td><td>'+C.mlVerdict+'</td></tr>';
        } else {
          t+='<tr><td>market</td><td>no line yet</td></tr>';
        }
        var hurt=function(team){
          var l=(D.injuries||{})[team]||[]; if(!l.length) return esc(team)+': none listed';
          return esc(team)+': '+l.map(function(x){return esc(x.name)+' ('+esc(x.pos)+') <b>'+esc(x.status)+'</b>'+(x.detail?', '+esc(x.detail):'');}).join('; ');
        };
        if(D.injuriesAt) t+='<tr><td>injuries</td><td>'+hurt(r.h)+'<br>'+hurt(r.a)+
          '<br><span style="color:var(--muted)">Skill players not listed Active. The line above already reflects them: injury news is what moves it.</span></td></tr>';
        t+='<tr><td>ratings</td><td>'+esc(r.h)+' offence <b>'+(D.ratings.off[r.h]||0).toFixed(2)+
          '</b>, defence <b>'+(D.ratings.def[r.h]||0).toFixed(2)+'</b><br>'+
          esc(r.a)+' offence <b>'+(D.ratings.off[r.a]||0).toFixed(2)+
          '</b>, defence <b>'+(D.ratings.def[r.a]||0).toFixed(2)+'</b></td></tr>';
        t+='<tr><td>honestly</td><td>'+C.gameHonestly+'</td></tr>';
        return t+'</table>'+matchupHtml(r)+cheatHtml(r);
      };
    }

    /* ---- the drawer ----
       A row opens it; the player's id goes in the URL so a row is a link;
       Escape, the scrim, the close button and the back button close it.
       Its tabs: the overview (the row's reasoning), the alternate lines as
       buttons, the recent games the data file carries. Everything about
       the window is feature-detected so the board mounts without one. */
    var hist=(typeof window!=='undefined'&&typeof window.history!=='undefined'&&window.history&&window.history.pushState)?window.history:null;
    var loc=(typeof window!=='undefined'&&window.location)||null;
    var drawerEl=document.getElementById('drawer'), scrimEl=document.getElementById('scrim');
    state.drawer=null;
    var rowIdOf=function(r){ return r.p?String(r.p.id):r.g?String(r.g.id):null; };
    var findRow=function(id){ var rows=app.__rows||[]; for(var i=0;i<rows.length;i++) if(rowIdOf(rows[i])===id) return i; return -1; };
    /* Only a gesture pushes a history entry; the board's own tidying
       (a row that vanished under a filter, a link to nobody) replaces
       the entry it is on, so Back and Forward keep meaning what they did. */
    var setUrl=function(id,kind,replace){
      if(!hist||!loc) return;
      var url=id?'?'+(kind==='g'?'game':'player')+'='+encodeURIComponent(id)+'&prop='+encodeURIComponent(state.view):(loc.pathname||'');
      try{ if(replace&&hist.replaceState) hist.replaceState(null,'',url); else hist.pushState(null,'',url); }catch(e){}
    };
    function openDrawer(i,opener,quiet){
      var r=app.__rows&&app.__rows[i]; if(!r) return;
      var id=rowIdOf(r), kind=r.p?'p':'g', d=state.drawer;
      var same=d&&d.id===id&&d.kind===kind;
      state.drawer={id:id, kind:kind, tab:same?d.tab:'over', rung:same?d.rung:null, opener:opener||(d&&d.opener)||null};
      if(!quiet&&!same) setUrl(id,kind);
      renderDrawer();
      var c=document.getElementById('dclose'); if(c&&c.focus) c.focus();
    }
    /* Focus goes back to the row that opened the drawer -- the live one,
       since a re-render in between rebuilt the rows. */
    var liveOpener=function(d){
      var i=findRow(d.id);
      if(i>=0&&app.querySelector){ var el=app.querySelector('.row[data-i="'+i+'"]'); if(el) return el; }
      return d.opener;
    };
    function closeDrawer(how){
      if(!state.drawer) return;
      var d=state.drawer, op=liveOpener(d); state.drawer=null; state.pin=null;
      if(drawerEl) drawerEl.hidden=true; if(scrimEl) scrimEl.hidden=true;
      if(how==='replace') setUrl(null,null,true); else if(!how) setUrl(null);
      if(op&&op.focus) op.focus();
    }
    /* A player by id. Under the twenty-row cut, the cut lifts; behind a
       filter, the filter clears; under the eighty-row cap, his row is
       pinned. On no view at all: closed, quietly, the board as it was. */
    function openById(id,quiet){
      var i=findRow(id);
      /* Under the cut but on the view (a featured card, a deep link while
         sorted by edge): pin him and lift the cut, the filters untouched. */
      if(i<0){ state.pin=id; state.showAll=true; render(); i=findRow(id); if(i<0){ state.pin=null; } }
      if(i<0){
        var was={showAll:state.showAll,team:state.team,pos:state.pos,q:state.q,starOnly:state.starOnly,game:state.game};
        state.showAll=true; state.team=''; state.game=''; state.pos=''; state.q=''; state.starOnly=false; state.pin=id;
        var qEl=document.getElementById('q'); if(qEl) qEl.value='';
        render(); i=findRow(id);
        if(i<0){ state.showAll=was.showAll; state.team=was.team; state.game=was.game; state.pos=was.pos; state.q=was.q; state.starOnly=was.starOnly; state.pin=null; render(); closeDrawer('replace'); return; }
      }
      openDrawer(i,null,quiet);
    }
    var propLabelOf=function(r){
      if(!r.p) return '';
      return state.view==='td'?'Anytime TD':N.STATS[state.view]?N.STATS[state.view].label+' o'+r.line:'';
    };
    function renderDrawer(){
      var d=state.drawer; if(!d||!drawerEl) return;
      var i=findRow(d.id); if(i<0){ closeDrawer('replace'); return; }
      var r=app.__rows[i]; r.i=i;
      document.getElementById('dtitle').textContent = r.p ? r.p.name : (r.a+' at '+r.h);
      var dk=document.getElementById('dkick');
      if(dk) dk.textContent = r.p ? (r.p.team+(r.p.opp?' vs '+r.p.opp:'')) : ('Week '+D.week);
      var df=document.getElementById('dface');
      if(df) df.innerHTML = r.p ? (F?F.face(cfg.league,r.p.id,150,'large'):'')+mark(r.p.team,28) : mark(r.a,28)+mark(r.h,28);
      /* The hero's tint: the player's team; for a game, the home side. */
      var dh=document.getElementById('dhead'), tint=tintOf(r.p?r.p.team:r.h);
      /* A DOM attribute, not markup, so no esc(): the value is a bare colour teams.js validated at the source. */
      if(dh) dh.setAttribute('style', tint?'background:'+tint:'');
      document.getElementById('dsub').textContent = r.p ? ((r.p.pos?r.p.pos+' · ':'')+'Model rank '+rankOf(r)+' · '+propLabelOf(r))
        : [r.g&&r.g.venue, r.g&&r.g.date&&isFinite(Date.parse(r.g.date))?new Date(r.g.date).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}):'', weatherOf(r.g)].filter(Boolean).join(' · ')||('week '+D.week);
      var db=document.getElementById('dbands');
      if(db) db.innerHTML = (r.p&&app.__bands) ? app.__bands(r) : '';
      /* A player's tabs: the overview (Track, how he gets there),
         the alternate lines, the recent games, and the arithmetic (every
         term the model used, as cells). A game row has only its table. */
      var tabs=[{id:'over',label:'Overview'}];
      if(r.p&&app.__ladder) tabs.push({id:'ladder',label:'Alternate lines'});
      if(r.p) tabs.push({id:'recent',label:'Recent games'});
      if(r.p&&app.__over) tabs.push({id:'arith',label:'The arithmetic'});
      if(!tabs.some(function(t){return t.id===d.tab;})) d.tab='over';
      seg(document.getElementById('dtabs'),tabs,d.tab,function(v){ if(state.drawer){ state.drawer.tab=v; renderDrawer(); } });
      document.getElementById('dbody').innerHTML = d.tab==='ladder'?ladderTab(r):d.tab==='recent'?recentTab(r):d.tab==='arith'?app.__detail(r):(r.p&&app.__over)?app.__over(r):app.__detail(r);
      drawerEl.hidden=false; if(scrimEl) scrimEl.hidden=false;
      syncCompareBtn();
    }
    /* The alternate lines as buttons. The rung nearest the row's line is
       pressed first; a press moves the headline and the recent-games
       threshold. */
    function ladderTab(r){
      var rungs=app.__ladder?app.__ladder(r):[];
      if(!rungs.length) return '<p>No alternate lines for this row.</p>';
      var d=state.drawer, near=0;
      rungs.forEach(function(g,i){ if(Math.abs(g.line-r.line)<Math.abs(rungs[near].line-r.line)) near=i; });
      /* The book's rung first when there is one: it is the line on the row. */
      rungs.forEach(function(g,i){ if(g.book!=null) near=i; });
      if(d.rung==null||!rungs.some(function(g){return g.at===d.rung;})) d.rung=rungs[near].at;
      var cur=rungs.filter(function(g){return g.at===d.rung;})[0];
      /* A rung is "N or more", which is the over of N - 0.5; said once in the verdict so 25+ and over 25.5 are never read as one line. */
      var h='<p class="verdict"><b>'+cur.at+'+</b> (over '+(cur.at-0.5)+')'+(cur.book!=null?', the book\'s line,':'')+' hits <b>'+pct(cur.prob,0)+'</b> of the time.</p>'+
        '<p class="lhead">Every line, read off the same games as the row: N+ means N or more. Press one.</p><div class="rungs" id="rungs">';
      rungs.forEach(function(g){
        var on=g.at===d.rung;
        h+='<button class="rung'+(on?' near':'')+(g.book!=null?' book':'')+'" type="button" data-rung="'+g.at+'" aria-pressed="'+on+'">'+
          '<b>'+(g.book!=null?'o'+esc(g.book):g.at+'+')+'</b><span class="rp">'+pct(g.prob,0)+'</span>'+(g.book!=null?'<small>book</small>':'')+'</button>';
      });
      return h+'</div>'+trackBtn(r,state.view,d.rung);
    }
    /* The recent games the data file carries: a bar a game, newest on the
       right, the threshold the pressed rung (or the row's line; for a
       touchdown, one), and how many games cleared it. */
    function recentTab(r){
      var rec=r.p&&r.p.recent;
      if(!rec||!rec.length) return '<p>No game log for him yet: the data file carries a player\'s last few games, and he has none on file.</p>';
      var stat=N.STATS[state.view]?state.view:null, d=state.drawer;
      var thr=stat?(d.rung!=null?d.rung:Math.ceil(r.line)):1;
      var vals=stat?N.recentValues(stat,rec):rec.map(function(x){return Number(x[6])||0;});
      var hits=stat?N.recentHits(stat,rec,thr):vals.filter(function(v){return v>=1;}).length;
      var under=!!(stat&&d.rung==null&&r.atBook&&r.q&&r.q.side==='under');
      var head=stat
        ? (under
          ? '<p class="verdict">He stayed under <b>'+r.line+'</b> in <b>'+(rec.length-hits)+'</b> of the last <b>'+rec.length+'</b> games.</p>'
          : '<p class="verdict">He reached <b>'+thr+'+</b> in <b>'+hits+'</b> of the last <b>'+rec.length+'</b> games.</p>')
        : '<p class="verdict">He scored in <b>'+hits+'</b> of the last <b>'+rec.length+'</b> games.</p>';
      var rows=rec.slice().reverse(), vs=vals.slice().reverse();
      var max=Math.max(thr,Math.max.apply(null,vs),1), H=110, step=34, Wd=rows.length*step+8;
      var svg='<svg class="bars" viewBox="0 0 '+Wd+' '+(H+30)+'" role="img" aria-label="The last '+rec.length+' games, newest on the right">';
      rows.forEach(function(x,k){
        var v=vs[k], h=Math.max(1,Math.round(v/max*H)), bx=k*step+6;
        // The value above the bar, or inside its top when the bar reaches the top of the chart.
        var ly=H-h-3, inBar=ly<10; if(inBar) ly=H-h+13;
        svg+='<rect class="bar'+(v>=thr-0.5?' hit':'')+'" x="'+bx+'" y="'+(H-h)+'" width="22" height="'+h+'" rx="3"></rect>'+
          '<text class="bv'+(inBar?' in':'')+'" x="'+(bx+11)+'" y="'+ly+'" text-anchor="middle">'+v+'</text>'+
          '<text class="bl" x="'+(bx+11)+'" y="'+(H+13)+'" text-anchor="middle">'+esc(x[1])+'</text>';
      });
      var ty=H-Math.round(thr/max*H);
      svg+='<line class="thr" x1="0" x2="'+Wd+'" y1="'+ty+'" y2="'+ty+'"></line></svg>';
      /* The log's columns: the model's own where it names them (nba.js RECENT_COLUMNS), football's otherwise. */
      var cols=Array.isArray(N.RECENT_COLUMNS)?N.RECENT_COLUMNS:null, t;
      if(cols){
        t='<table class="glog"><tr><td>game</td>'+cols.map(function(c){ return '<td>'+esc(c.label)+'</td>'; }).join('')+'</tr>';
        rec.forEach(function(x){
          t+='<tr><td>'+esc(N.recentDate(x[0]))+' '+esc(x[1])+'</td>'+cols.map(function(c){ return '<td>'+esc(Number(x[c.at])||0)+'</td>'; }).join('')+'</tr>';
        });
      } else {
        t='<table class="glog"><tr><td>game</td><td>rec yds (catches)</td><td>rush</td><td>pass</td><td>TD</td></tr>';
        rec.forEach(function(x){
          t+='<tr><td>'+esc(N.recentDate(x[0]))+' '+esc(x[1])+'</td><td>'+x[2]+' ('+x[3]+')</td><td>'+x[4]+'</td><td>'+x[5]+'</td><td>'+x[6]+'</td></tr>';
        });
      }
      return head+svg+t+'</table><p>Newest on the right; the dashed line is the threshold; a bar in the accent cleared it.</p>';
    }
    if(drawerEl&&drawerEl.addEventListener) drawerEl.addEventListener('click',function(e){
      var lb=e.target&&e.target.closest?e.target.closest('[data-logbet],[data-trackbook]'):null;
      if(lb){ var isTrack=lb.hasAttribute('data-trackbook'); toggleBookBet(lb.getAttribute(isTrack?'data-trackbook':'data-logbet'),isTrack); return; }
      var tb=e.target&&e.target.closest?e.target.closest('[data-track]'):null;
      if(tb){ toggleTrack(tb.getAttribute('data-track')); return; }
      var b=e.target&&e.target.closest?e.target.closest('[data-rung]'):null;
      if(b&&state.drawer){ state.drawer.rung=+b.getAttribute('data-rung'); renderDrawer(); }
    });
    var dcloseEl=document.getElementById('dclose');
    if(dcloseEl&&dcloseEl.addEventListener) dcloseEl.addEventListener('click',function(){ closeDrawer(); });
    /* A phone's bottom sheet closes on a downward swipe that starts with
       the card scrolled to its top: a drag anywhere else is the scroll,
       and a mostly sideways drag is not a swipe down. The side panel on
       a wider screen (a touch laptop, a tablet in landscape) keeps its
       buttons and does not dismiss on a drag; the breakpoint is the
       stylesheet's. The threshold is well past a tap. */
    var SWIPE=120, touch=null;
    var phone=function(){ var mm=(typeof window!=='undefined'&&window.matchMedia)?window.matchMedia('(max-width:760px)'):null; return !!(mm&&mm.matches); };
    if(drawerEl&&drawerEl.addEventListener){
      drawerEl.addEventListener('touchstart',function(e){ var t=e.touches&&e.touches[0]; touch=t?{x:t.clientX, y:t.clientY, top:drawerEl.scrollTop||0}:null; },{passive:true});
      drawerEl.addEventListener('touchend',function(e){
        var t=e.changedTouches&&e.changedTouches[0]; if(!touch||!t) return;
        var dy=t.clientY-touch.y, dx=Math.abs(t.clientX-touch.x), fromTop=touch.top<=0; touch=null;
        if(fromTop&&dy>=SWIPE&&dx<dy&&phone()&&state.drawer) closeDrawer();
      },{passive:true});
    }
    if(scrimEl&&scrimEl.addEventListener) scrimEl.addEventListener('click',function(){ closeDrawer(); });
    /* ---- the compare tray ----
       Up to three players side by side, each with the number the current
       view ranks by, through the same row functions the board uses. */
    var trayEl=document.getElementById('tray');
    var rowFor=function(p){ return state.view==='td'?tdRow(p):N.STATS[state.view]?statRow(state.view,p,poolFor(state.view)):null; };
    var playerById=function(id){ var ps=D.players||[]; for(var i=0;i<ps.length;i++) if(String(ps[i].id)===id) return ps[i]; return null; };
    function renderTray(){
      if(!trayEl) return;
      var ids=state.compare.filter(function(id){ return !!playerById(id); }); state.compare=ids;
      trayEl.hidden=!ids.length;
      var h='';
      ids.forEach(function(id){
        var p=playerById(id), r=rowFor(p), edge=edgeOf(p.team);
        h+='<div class="tcard"'+(edge?' style="border-left-color:'+esc(edge)+'"':'')+'><div class="tname">'+face(p,32)+esc(p.name)+'<span class="pos">'+esc(p.team)+(p.opp?' vs '+esc(p.opp):'')+'</span></div>';
        if(!r) h+='<div class="tnum">—<small>not on this view</small></div>';
        else if(state.view==='td') h+='<div class="tnum">'+pct(r.s.prob,0)+'<small>to score</small></div>';
        else h+='<div class="tnum">'+fig(state.view,r.exp)+'<small>'+esc(unitOf(state.view))+' · o'+r.line+' hits '+pct(r.over,0)+'</small></div>';
        h+='<button type="button" data-untray="'+esc(id)+'" aria-label="Remove '+esc(p.name)+' from compare">×</button></div>';
      });
      document.getElementById('tcards').innerHTML=h;
      syncCompareBtn();
    }
    /* The drawer's Compare button says where the open player stands. */
    function syncCompareBtn(){
      var c=document.getElementById('dcompare'), d=state.drawer; if(!c) return;
      var ids=state.compare, inTray=d&&d.kind==='p'&&ids.indexOf(d.id)>=0, full=ids.length>=3;
      c.hidden=!(d&&d.kind==='p');
      c.textContent=inTray?'In compare ✓':'Compare';
      c.disabled=!!(full&&!inTray);
      c.title=c.disabled?'Three at a time: drop one from the tray first':'';
    }
    var dcompareEl=document.getElementById('dcompare');
    if(dcompareEl&&dcompareEl.addEventListener) dcompareEl.addEventListener('click',function(){
      var d=state.drawer; if(!d||d.kind!=='p') return;
      var at=state.compare.indexOf(d.id);
      if(at>=0) state.compare.splice(at,1); else if(state.compare.length<3) state.compare.push(d.id); else return;
      renderTray();
    });
    if(trayEl&&trayEl.addEventListener) trayEl.addEventListener('click',function(e){
      var b=e.target&&e.target.closest?e.target.closest('[data-untray]'):null; if(!b) return;
      state.compare=state.compare.filter(function(id){ return id!==b.getAttribute('data-untray'); }); renderTray();
    });
    var tclearEl=document.getElementById('tclear');
    if(tclearEl&&tclearEl.addEventListener) tclearEl.addEventListener('click',function(){ state.compare=[]; renderTray(); });

    /* The URL names a player or a game: open on it, and follow the back button. */
    function syncFromUrl(){
      if(!loc) return;
      var q; try{ q=new URLSearchParams(loc.search||''); }catch(e){ return; }
      var id=q.get('player')||q.get('game'), prop=q.get('prop');
      if(!id){ closeDrawer(true); return; }
      /* Whatever is open closes quietly first: the URL is the word now. */
      if(state.drawer&&state.drawer.id!==String(id)) closeDrawer(true);
      if(prop&&prop!==state.view&&((prop==='td'&&HAS_TD)||(prop==='game'&&HAS_GAMES)||Object.prototype.hasOwnProperty.call(N.STATS,prop))){ state.view=prop; render(); }
      openById(String(id),true);
    }
    if(typeof window!=='undefined'&&window.addEventListener) window.addEventListener('popstate',syncFromUrl);

    /* ---- the parlay slip ---- */
    var LEGS=[{id:3,label:'3 legs'},{id:4,label:'4 legs'},{id:5,label:'5 legs'}];
    var SCOPES=[{id:'slate',label:'All games'},{id:'game',label:'One game'}].concat(W?[{id:'stars',label:'Starred'}]:[]);
    var KINDS=[{id:'td',label:'Touchdowns'},{id:'props',label:'Yards & catches'},{id:'game',label:'Spread & total'}];
    var lift=N.DEFAULTS.parlayLift||{game:1,team:1};
    /* A model with no parlayProps has had no lift measured (the NBA's): no slip is offered. */
    var eligible=N.DEFAULTS.parlayProps||(HAS_TD?['td']:[]);
    var kindOf=function(prop){ return prop==='td'?'td':(prop==='spread'||prop==='total')?'game':'props'; };
    var LABEL={td:'Anytime TD',spread:'Spread',total:'Total'};
    /* Every open row the boards would offer, on every parlay-eligible prop,
       whatever the view, the search or the twenty-row cut shows. Counting
       props at the line setting in force. The record (track-football.mjs)
       builds its slips from the same rows the same way. */
    function buildCandidates(){
      var out=[];
      var on=function(prop){ return eligible.indexOf(prop)>=0 && state.kinds[kindOf(prop)]; };
      (D.players||[]).forEach(function(p){
        if(!available(p)) return;
        var g=openGame(p.team); if(!g) return;
        if(HAS_TD&&on('td')){
          var s=N.scoreAnytimeTD(p,{teamFactor:(D.teamFactors[p.team]||{}).off||1, oppFactor:p.opp?oppFactorFor(p.opp):1, usagePool:usagePool, scriptFactor:scriptOf(p.team), vacRec:vacR(p), vacRush:vacC(p)});
          if(s&&isFinite(s.prob)) out.push({key:g.id+'|'+p.id+'|td', playerId:String(p.id), gameId:g.id, team:p.team, opp:p.opp, name:p.name, prob:s.prob, prop:'td', propLabel:LABEL.td});
        }
        STAT_IDS.forEach(function(stat){
          if(!on(stat)) return;
          var y=N.statEligible(stat,p,null,{oppFactor:allowFor(p.opp,stat), vacRec:vacR(p), vacRush:vacC(p), home:p.home}); if(!y) return;
          // The replay counted a counting-prop leg only with 300+ games in its pool; so does the slip.
          // ...and "in its pool" means the games the over is actually read off, the stat's share nearest his level.
          var pool=poolFor(stat); if(N.poolReads(pool,y.exp).length<300) return;
          var line=N.lineFor(y.exp,multOf()), over=N.empiricalOver(y.exp,line,pool);
          if(over==null||!isFinite(over)) return;
          out.push({key:g.id+'|'+p.id+'|'+stat, playerId:String(p.id), gameId:g.id, team:p.team, opp:p.opp, name:p.name, prob:over, prop:stat, propLabel:N.STATS[stat].label+' o'+line, line:line});
        });
      });
      (HAS_GAMES?D.games||[]:[]).forEach(function(g){
        if(!g.line||g.completed||Date.parse(g.date)<=Date.now()) return;
        var pr=N.projectGame(D.ratings,g.home,g.away,{neutral:!!g.neutral,wind:g.wind,indoor:!!g.indoor}), pick=N.pickGame(pr,g.line); if(!pick) return;
        ['spread','total'].forEach(function(prop){
          var k=pick[prop]; if(!on(prop)||!k||!isFinite(k.prob)) return;
          out.push({key:g.id+'|game|'+prop, playerId:'game', gameId:g.id, team:prop==='spread'?(k.side==='home'?g.home:g.away):null, opp:null,
            name:g.away+' at '+g.home, prob:k.prob, prop:prop, propLabel:sideName(g,k,prop), line:k.line!=null?k.line:null, side:k.side});
        });
      });
      return out;
    }
    function suggest(n){
      /* From the stars: the same candidates, the same gates, narrowed to
         the players on the watchlist, then one leg per game as the slate. */
      var stars=state.slipScope==='stars';
      state.candidates = stars
        ? buildCandidates().filter(function(c){ return c.playerId!=='game'&&W&&W.has(state.watch,W.watchKey({league:cfg.league,playerId:c.playerId})); })
        : buildCandidates();
      app.__candidates=state.candidates; // what the suggester saw, for the tests
      var out=P?P.suggestParlay(state.candidates,{legs:n,scope:state.slipScope==='game'?'game':'slate',gameId:state.slipGame,lift:lift}):null;
      if(!out){
        var games={}, who={}; state.candidates.forEach(function(c){games[c.gameId]=1; who[c.playerId]=1;});
        var have=Object.keys(games).length, starred=Object.keys(who).length;
        state.slipError = state.slipScope==='game'
          ? (state.slipGame?'That game does not have '+n+' legs of the kinds switched on.':'Pick a game first.')
          : stars
            ? 'Only '+starred+' starred player'+(starred===1?'':'s')+' with a leg on offer, in '+have+' game'+(have===1?'':'s')+' — a '+n+'-leg slip from your stars needs '+n+' games, one leg per game. Star more, or switch on more kinds.'
            : 'Only '+have+' game'+(have===1?'':'s')+' still open — a '+n+'-leg parlay from the slate needs '+n+', one leg per game.';
        state.slip=null;
      } else { state.slip=out; state.slipError=null; }
      state.slipLegs=n; render();
    }
    function slipHtml(){
      var h='';
      if(state.slipError) h+='<div class="slip warn"><h3>Cannot build that slip</h3><div>'+esc(state.slipError)+'</div></div>';
      var s=state.slip; if(!s) return h;
      var c=s.combined, g=state.slipScope==='game'&&gameOf[s.legs[0].team];
      h+='<div class="slip"><h3>Suggested parlay — '+s.legs.length+' legs · '+(g?esc(g.away+' at '+g.home):'from '+c.distinctGames+' different games')+'</h3>';
      var kinds=KINDS.filter(function(k){return state.kinds[k.id];}).map(function(k){return k.label.toLowerCase();}).join(', ')||'nothing';
      h+='<div class="how">The '+(g?'best legs in this game, one per player':(state.slipScope==='stars'?'best leg from your stars, one per game, across ':'best leg from each of ')+s.legs.length+' different games')+
        ', drawn from '+esc(kinds)+'. Ranked by chance to cash, never by a price: the site shows chances, not odds.</div>';
      s.legs.forEach(function(l){
        h+='<div class="leg"><div>'+(l.playerId==='game'?'':face({id:l.playerId},24))+esc(l.name)+' <span class="lp">'+(l.playerId==='game'?'':esc(l.team)+(l.opp?' vs '+esc(l.opp):'')+' · ')+esc(l.propLabel)+'</span></div><div><span class="lp">'+pct(l.prob,0)+'</span></div></div>';
      });
      var shown=c.adjusted!=null?c.adjusted:c.prob;
      h+='<div class="slipsum">';
      h+='<div><span class="big">'+pct(c.prob,c.prob<0.1?2:1)+'</span><span class="lbl">the legs multiplied</span></div>';
      if(c.adjusted!=null&&Math.abs(c.adjusted-c.prob)>1e-9) h+='<div><span class="big">'+pct(c.adjusted,c.adjusted<0.1?2:1)+'</span><span class="lbl">adjusted: same-team legs cash '+lift.team+'× the product on the replay</span></div>';
      h+='</div>';
      var applied=function(k,what){ var m=lift[k]; return m&&m!==1 ? ' The adjusted number applies '+m+'.' : ''; };
      var note={ none:'Legs from different games multiply honestly: on the replay, cross-game slips cashed at or a little above the product.',
        game:'One game, no two legs on one team. On the replay these cashed about the product, the same as different games.'+applied('game'),
        mixed:'One game, some legs on the same team. On the replay these cashed about the product; a quarterback and his receiver rise together, two backs share the carries.'+applied('mixed'),
        team:'Every leg on one team. Touchdowns on one team are shared, so all-touchdown slips like this cashed well under the product on the replay; yards legs on one team rise together.'+applied('team'),
        player:'The same player on more than one prop. His legs rise and fall together: on the replay these cashed well above the product.'+applied('player'),
        severe:'The same player twice: the number is meaningless.' }[c.correlation];
      h+='<div class="slipwarn '+c.correlation+'">'+note+' Shade the top of the board: the legs it likes most run a little hot.</div>';
      h+='<div class="actions"><button type="button" data-clearslip>Clear slip</button></div></div>';
      return h;
    }
    function renderParlayControls(){
      var box=document.getElementById('parlayctl'); if(!box) return;
      var on=eligible.length>0;
      /* One button in the controls row opens the strip; a slip on screen
         keeps it open. Without an eligible prop there is no button. */
      var pw=document.getElementById('parlaywrap'); if(pw) pw.hidden=!on;
      var open=on&&(state.parlayOpen||!!state.slip||!!state.slipError);
      seg(document.getElementById('parlayseg'),[{id:'on',label:'Suggest a parlay'}],open?'on':'',function(){
        /* Read the state as it is now, not as it was when the button was built. */
        var now=state.parlayOpen||!!state.slip||!!state.slipError;
        state.parlayOpen=!now; if(!state.parlayOpen){ state.slip=null; state.slipError=null; state.slipLegs=null; }
        render();
      });
      box.hidden=!open; if(!open) return;
      seg(document.getElementById('plegs'),LEGS,state.slipLegs,suggest);
      /* Kinds are toggles, not a choice: several may be on. Only kinds with an eligible prop are offered. */
      var kh=document.getElementById('pkinds'); kh.innerHTML='';
      KINDS.filter(function(k){ return eligible.some(function(p){return kindOf(p)===k.id;}); }).forEach(function(k){
        var b=el('button',null,k.label); b.type='button'; b.setAttribute('aria-pressed',String(!!state.kinds[k.id]));
        b.addEventListener('click',function(){ state.kinds[k.id]=!state.kinds[k.id]; if(state.slipLegs) suggest(state.slipLegs); else render(); });
        kh.appendChild(b);
      });
      seg(document.getElementById('pscope'),SCOPES,state.slipScope,function(v){ state.slipScope=v; if(v==='slate') state.slipGame=null; if(state.slipLegs) suggest(state.slipLegs); else render(); });
      var wrap=document.getElementById('pgamewrap'), sel=document.getElementById('pgame');
      wrap.hidden=state.slipScope!=='game';
      if(!wrap.hidden){
        var open=(D.games||[]).filter(function(g){return !g.completed&&Date.parse(g.date)>Date.now();});
        if(!state.slipGame&&open.length) state.slipGame=open[0].id;
        sel.innerHTML='';
        open.forEach(function(g){ var o=el('option',null,g.away+' at '+g.home); o.value=g.id; o.selected=g.id===state.slipGame; sel.appendChild(o); });
        sel.onchange=function(){ state.slipGame=sel.value; if(state.slipLegs) suggest(state.slipLegs); };
      }
    }

    var SORTS=(BK?[{id:'gap',label:'Gap'}]:[]).concat([{id:'proj',label:'Projection'},{id:'boost',label:'vs his average'}]);
    /* The positions the board files under, in depth-chart order. A safety
       with a trick-play record is on the board under All and is not a
       button: roster noise is not navigation. */
    var POS_ORDER=cfg.positions||['QB','RB','WR','TE','FB'];
    /* Both lists come from the players, once: a team on a bye has no game
       this week and is still on the board, so it is still a choice. */
    var TEAMS=[], POSS=[];
    (D.players||[]).forEach(function(p){
      if(p.team&&gameOf[p.team]&&TEAMS.indexOf(p.team)<0) TEAMS.push(p.team);
      if(p.pos&&POS_ORDER.indexOf(p.pos)>=0&&POSS.indexOf(p.pos)<0) POSS.push(p.pos);
    });
    TEAMS.sort(); POSS.sort(function(a,b){ return POS_ORDER.indexOf(a)-POS_ORDER.indexOf(b); });
    var teamSel=document.getElementById('teamsel');
    if(teamSel){
      var allTeams=el('option',null,'All teams'); allTeams.value=''; teamSel.appendChild(allTeams);
      TEAMS.forEach(function(t){ var o=el('option',null,t); o.value=t; teamSel.appendChild(o); });
      teamSel.onchange=function(){ state.team=teamSel.value||''; render(); };
    }
    /* A game at a time: the slate's games in start order. Only on a page that carries the control. */
    var gameSel=document.getElementById('gamesel');
    if(gameSel){
      var allGames=el('option',null,'All games'); allGames.value=''; gameSel.appendChild(allGames);
      (D.games||[]).slice().sort(function(a,b){ return String(a.date).localeCompare(String(b.date)); }).forEach(function(g){
        if(!g.home||!g.away) return;
        var o=el('option',null,g.away+' at '+g.home+(whenOf(g.home)?' · '+whenOf(g.home):'')); o.value=String(g.id); gameSel.appendChild(o);
      });
      gameSel.onchange=function(){ state.game=gameSel.value||''; render(); };
    }
    function renderFilters(){
      if(teamSel) teamSel.value=state.team;
      if(gameSel) gameSel.value=state.game;
      var sw=document.getElementById('starwrap'); if(sw) sw.hidden=!W;
      if(W) seg(document.getElementById('starseg'),[{id:'on',label:'Starred only'}],state.starOnly?'on':'',function(){ state.starOnly=!state.starOnly; render(); });
      var wrap=document.getElementById('poswrap'); if(wrap) wrap.hidden=!POSS.length;
      if(POSS.length) seg(document.getElementById('posseg'),[{id:'',label:'All'}].concat(POSS.map(function(x){return {id:x,label:x};})),state.pos,function(v){state.pos=v;render();});
    }

    /* The header's stat tile: players projected, when the board was built,
       and the graded record when there is one. A number the page does not
       have is a cell it does not show. */
    function renderTile(){
      var t=document.getElementById('tile'); if(!t) return;
      var cell=function(v,l){ return '<div><b>'+esc(String(v))+'</b><span>'+l+'</span></div>'; };
      /* How old the board is, in words a reader can act on; a build over a day old is flagged. The prices' age beside it when there are any. */
      var age=function(iso){ var m=Math.round((Date.now()-Date.parse(iso))/60000); return !isFinite(m)||m<0?null:m<60?m+'m':m<48*60?Math.round(m/60)+'h':Math.round(m/1440)+'d'; };
      var built=age(D.generated), old=built&&Date.now()-Date.parse(D.generated)>26*3600e3;
      var h=cell((D.players||[]).filter(function(p){ return !!gameOf[p.team]; }).length,'players projected')+(built?'<div'+(old?' class="old"':'')+'><b>'+esc(built)+'</b><span>since the board was built</span></div>':'');
      var pf=cfg.props&&cfg.props.fetched?age(cfg.props.fetched):null;
      if(pf) h+=cell(pf,'since prices were read');
      if(cfg.record&&cfg.record.total) h+=cell(Number(cfg.record.total).toLocaleString('en-US'),'predictions graded');
      t.innerHTML=h;
    }
    function render(){
      seg(document.getElementById('view'),VIEWS,state.view,function(v){state.view=v;closeDrawer();state.showAll=false;render();});
      seg(document.getElementById('lineseg'),LINES,state.lineMult,function(v){state.lineMult=v;render();});
      seg(document.getElementById('sortseg'),SORTS,state.sort,function(v){state.sort=v;render();});
      /* The controls row shows on every view; on the game view only the
         parlay button in it applies, so the rest of the row hides. */
      var isGame=state.view==='game';
      document.getElementById('controls').hidden=false;
      ['linewrap','sortwrap','teamwrap','gamewrap','poswrap','starwrap'].forEach(function(id){ var e=document.getElementById(id); if(e) e.hidden=isGame; });
      document.getElementById('linewrap').hidden = !N.STATS[state.view];
      if(!isGame) renderFilters();
      document.getElementById('find').hidden = isGame;
      renderParlayControls();
      document.getElementById('tagline').textContent=cfg.league+' — '+(typeof cfg.slate==='function'?cfg.slate(D):D.season+' week '+D.week);
      renderTile();

      /* One plain sentence up front; the replay numbers that back it sit
         behind a disclosure. Users scan, and the first row matters more
         than the bias figure to anyone who has not asked for it. */
      var noteHtml=function(s){
        var i=s.indexOf('Checked against');
        if(i<0) return s;
        return s.slice(0,i)+'<details class="how"><summary>How it was checked</summary><p>'+s.slice(i)+'</p></details>';
      };
      var note=document.getElementById('note');
      if(state.view==='td'&&HAS_TD) note.innerHTML=noteHtml(C.noteTD);
      else if(N.STATS[state.view]) note.innerHTML=noteHtml(C.noteStat[state.view]);
      else if(HAS_GAMES) note.innerHTML=C.noteGames;

      if(state.view==='td'&&HAS_TD) renderTD();
      else if(N.STATS[state.view]) renderStat(state.view);
      else if(HAS_GAMES) renderGames();
      renderDrawer();
      renderTray();
    }

    var q=document.getElementById('q');
    if(q){
      q.addEventListener('input',function(){ state.q=q.value.trim(); render(); });
      // "/" jumps to the box from anywhere on the page, like a search engine.
      document.addEventListener('keydown',function(e){
        if(state.drawer) return; // the search box is behind the dialog
        if(e.key==='/'&&document.activeElement!==q&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ e.preventDefault(); q.focus(); }
      });
    }
    document.addEventListener('keydown',function(e){
      if(!state.drawer||!drawerEl) return;
      if(e.key==='Escape'){ e.preventDefault(); closeDrawer(); return; }
      /* Tab stays inside the drawer while it is open. */
      if(e.key==='Tab'&&drawerEl.querySelectorAll){
        var f=Array.prototype.filter.call(drawerEl.querySelectorAll('button,input,select,a[href]'),function(el){ return !el.hidden&&!el.disabled; });
        if(!f.length) return;
        var first=f[0], last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); }
      }
    });
    app.addEventListener('click',function(e){
      if(e.target.closest('[data-clearslip]')){ state.slip=null; state.slipError=null; state.slipLegs=null; render(); return; }
      if(e.target.closest('[data-more]')){ state.showAll=true; render(); return; }
      var st=e.target.closest('[data-star]'); if(st){ toggleStar(st.getAttribute('data-star'),st); return; }
      var fc=e.target.closest('[data-fid]'); if(fc){ openById(String(fc.getAttribute('data-fid'))); return; }
      var btn=e.target.closest('.row'); if(!btn) return;
      openDrawer(+btn.getAttribute('data-i'),btn);
    });

    /* The footer is one line. The replay tables and the forward record
       live on record.html (record-page.js), one page for every league,
       because the record is the model's honesty, not part of any row:
       under every table it read as noise. What stays here is what this
       board has graded, the headline prop's bias, and the way there. */
    function footLine(){
      var R=cfg.record, h='';
      if(R&&R.total){
        var td=R.props&&R.props.td;
        h+='<p><b>'+Number(R.total).toLocaleString('en-US')+'</b> predictions graded against what this board published'+
          (td&&isFinite(td.bias)?' · anytime touchdown off by <b>'+(td.bias>=0?'+':'−')+Math.abs(Number(td.bias)).toFixed(1)+'pp</b>':'')+
          ' · <a href="'+recordHref()+'">the record, and how the replay graded every prop →</a></p>';
      } else {
        h+='<p>Nothing graded yet: predictions are recorded before '+esc(BEFORE)+' and graded once the games are final. <a href="'+recordHref()+'">How the replay graded every prop →</a></p>';
      }
      return h+'<p>Data: ESPN, no key required. Built '+esc((D.generated||'').slice(0,16).replace('T',' '))+' UTC from '+esc(D.gamesCached)+' games.'+(C.footNote?' '+C.footNote:'')+'</p>';
    }
    document.getElementById('foot').innerHTML = footLine();

    render();
    syncFromUrl();
  }

  window.BetHouseFootballBoard = { mount: mount };
})();
