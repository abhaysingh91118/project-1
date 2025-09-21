document.addEventListener('DOMContentLoaded',()=>{
  const toggle=document.querySelector('.nav__toggle');
  const menu=document.getElementById('primary-menu');
  const yearEl=document.getElementById('year');
  
  // Authentication elements
  const accountLink = document.getElementById('accountLink');
  const loginLink = document.getElementById('loginLink');
  const logoutLink = document.getElementById('logoutLink');
  const logoutInProfileBtn = document.getElementById('logoutInProfileBtn');

  // Dev bypass: add ?bypassAuth=1 to URL to simulate a logged-in user
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('bypassAuth') === '1') {
      // Seed dummy auth data
      localStorage.setItem('userToken','dev-bypass-token');
      if (!localStorage.getItem('userEmail')) localStorage.setItem('userEmail','dev@example.com');
      if (!localStorage.getItem('userName')) localStorage.setItem('userName','Developer User');
      // Optionally remember across visits
      localStorage.setItem('rememberMe','true');
      // Clean URL (remove query param) without reloading
      const url = new URL(window.location.href);
      url.searchParams.delete('bypassAuth');
      window.history.replaceState({},'',url.toString());
    }
  } catch(_) {}

  if(yearEl){yearEl.textContent=new Date().getFullYear();}

  if(toggle&&menu){
    const setState=(open)=>{
      toggle.setAttribute('aria-expanded',String(open));
      menu.classList.toggle('is-open',open);
      toggle.setAttribute('aria-label',open? 'Close menu':'Open menu');
      document.body.style.overflow= open? 'hidden':'auto';
    };
    toggle.addEventListener('click',()=>{
      const isOpen=menu.classList.contains('is-open');
      setState(!isOpen);
    });
    menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setState(false)));
  }

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(link=>{
    link.addEventListener('click',e=>{
      const id=link.getAttribute('href');
      if(id && id.length>1){
        const target=document.querySelector(id);
        if(target){
          e.preventDefault();
          target.scrollIntoView({behavior:'smooth',block:'start'});
        }
      }
    });
  });

  // Profile: avatar upload and localStorage persistence
  const form=document.getElementById('profileForm');
  const avatarInput=document.getElementById('avatarInput');
  const avatarBtn=document.getElementById('avatarBtn');
  const avatarImg=document.getElementById('avatarImg');
  const displayName=document.getElementById('displayName');
  const displayEmail=document.getElementById('displayEmail');

  const STORAGE_KEY='spower.profile.v1';
  
  // Country -> dial code mapping (minimal set; extend as needed)
  const COUNTRY_DIAL_CODES = {
    'india': '+91',
    'united states': '+1', 'usa': '+1', 'us': '+1',
    'united kingdom': '+44', 'uk': '+44',
    'canada': '+1',
    'australia': '+61',
    'germany': '+49',
    'france': '+33',
    'italy': '+39',
    'spain': '+34',
    'china': '+86',
    'japan': '+81',
    'pakistan': '+92',
    'bangladesh': '+880',
    'nepal': '+977',
    'sri lanka': '+94',
  };

  function getDialCodeForCountry(countryName){
    if(!countryName) return '';
    const key = String(countryName).trim().toLowerCase();
    return COUNTRY_DIAL_CODES[key] || '';
  }

  // Auto-prefix phone with country dial code in profile modal
  const profileCountryInput = form ? form.elements.namedItem('Country') : null;
  const profilePhoneInput = form ? form.elements.namedItem('phone') : null;
  function maybePrefixPhoneWithDialCode(phoneEl, countryEl){
    if(!phoneEl || !countryEl) return;
    const dial = getDialCodeForCountry(countryEl.value);
    if(!dial) return;
    const val = phoneEl.value.trim();
    if(!val){
      phoneEl.value = `${dial} `;
      return;
    }
    if(!val.startsWith('+')){
      phoneEl.value = `${dial} ${val}`;
      return;
    }
    // If starts with + but not with correct dial, don't override user's input
  }
  if(profileCountryInput){
    ['change','blur'].forEach(evt=>profileCountryInput.addEventListener(evt,()=>{
      maybePrefixPhoneWithDialCode(profilePhoneInput, profileCountryInput);
    }));
  }
  const API_BASE_URL = 'http://localhost:3000/api';

  // Load profile from database
  const loadProfile=async()=>{
    try{
      // Check if user is logged in
      const token = localStorage.getItem('userToken');
      const email = localStorage.getItem('userEmail');
      
      if(token && email && email !== 'you@example.com') {
        // Try to load from database with authentication
        const response = await fetch(`${API_BASE_URL}/profile/${encodeURIComponent(email)}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if(response.ok) {
          const data = await response.json();
          if(data && data.email) {
            // Load from database
            if(form){
              // Map database fields to form fields
              const fieldMapping = {
                'first_name': 'FirstName',
                'last_name': 'Last Name',
                'phone': 'phone',
                'address': 'Address',
                'email': 'Email',
                'education': 'Education',
                'country': 'Country',
                'state': 'State'
              };
              
              Object.entries(fieldMapping).forEach(([dbField, formField])=>{
                const input=form.elements.namedItem(formField);
                if(input && 'value' in input && data[dbField]){ 
                  input.value=data[dbField]; 
                }
              });
            }
            if(data.avatar_path){ 
              avatarImg.src = data.avatar_path.startsWith('http') ? data.avatar_path : `${API_BASE_URL}/${data.avatar_path}`;
            }
            const name=[data.first_name||'',data.last_name||''].filter(Boolean).join(' ');
            displayName.textContent=name||'Your name';
            displayEmail.textContent=data.email||'you@example.com';
            return;
          }
        }
      }
      
      // Fallback to localStorage
      const raw=localStorage.getItem(STORAGE_KEY);
      if(!raw) return;
      const data=JSON.parse(raw);
      if(form){
        Object.entries(data.fields||{}).forEach(([k,v])=>{
          const input=form.elements.namedItem(k);
          if(input && 'value' in input){ input.value=v; }
        });
      }
      if(data.avatar){ avatarImg.src=data.avatar; }
      if(data.fields){
        const name=[data.fields.firstName||'',data.fields.surname||''].filter(Boolean).join(' ');
        displayName.textContent=name||'Your name';
        displayEmail.textContent=data.fields.email||'you@example.com';
      }
    }catch(e){ 
      console.error('Failed to load profile',e);
      // Fallback to localStorage on error
      const raw=localStorage.getItem(STORAGE_KEY);
      if(raw) {
        const data=JSON.parse(raw);
        if(data.fields){
          const name=[data.fields.firstName||'',data.fields.surname||''].filter(Boolean).join(' ');
          displayName.textContent=name||'Your name';
          displayEmail.textContent=data.fields.email||'you@example.com';
        }
      }
    }
  };

  // Save profile to database
  const saveProfile=async(avatarDataUrl)=>{
    if(!form) return;
    const fields={};
    Array.from(form.elements).forEach(el=>{
      if(el.name){ fields[el.name]=el.value; }
    });
    
    const name=[fields.firstName||'',fields.surname||''].filter(Boolean).join(' ');
    displayName.textContent=name||'Your name';
    displayEmail.textContent=fields.email||'you@example.com';
    
    // Check if user is logged in
    const token = localStorage.getItem('userToken');
    
    if(token) {
      try {
        // Save to database with authentication
        const formData = new FormData();
        
        // Map form fields to database fields
        const fieldMapping = {
          'FirstName': 'first_name',
          'Last Name': 'last_name',
          'phone': 'phone',
          'Address': 'address',
          'Email': 'email',
          'Education': 'education',
          'Country': 'country',
          'State': 'state'
        };
        
        Object.entries(fieldMapping).forEach(([formField, dbField]) => {
          if(fields[formField]) {
            formData.append(dbField, fields[formField]);
          }
        });
        
        if(avatarDataUrl) {
          // Convert data URL to file for upload
          const response = await fetch(avatarDataUrl);
          const blob = await response.blob();
          const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
          formData.append('avatar', file);
        }
        
        const response = await fetch(`${API_BASE_URL}/profile`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });
        
        if(response.ok) {
          const result = await response.json();
          console.log('Profile saved to database:', result);
          
          // Update stored user info
          if(fields.email) {
            localStorage.setItem('userEmail', fields.email);
          }
          if(name) {
            localStorage.setItem('userName', name);
          }
        } else {
          throw new Error('Failed to save to database');
        }
      } catch(error) {
        console.error('Database save failed, using localStorage:', error);
        // Fallback to localStorage
        const existing=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
        const payload={
          fields,
          avatar: avatarDataUrl!==undefined ? avatarDataUrl : existing.avatar
        };
        localStorage.setItem(STORAGE_KEY,JSON.stringify(payload));
      }
    } else {
      // User not logged in, save to localStorage only
      const existing=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
      const payload={
        fields,
        avatar: avatarDataUrl!==undefined ? avatarDataUrl : existing.avatar
      };
      localStorage.setItem(STORAGE_KEY,JSON.stringify(payload));
    }
  };

  if(avatarBtn && avatarInput){
    avatarBtn.addEventListener('click',()=>avatarInput.click());
    avatarInput.addEventListener('change',()=>{
      const file=avatarInput.files && avatarInput.files[0];
      if(!file) return;
      const reader=new FileReader();
      reader.onload=()=>{
        const dataUrl=reader.result;
        avatarImg.src=dataUrl;
        saveProfile(dataUrl);
      };
      reader.readAsDataURL(file);
    });
  }

  // Modal logic for Profile
  const accountLinks=document.querySelectorAll('a[href="#account"], .account');
  const modal=document.getElementById('accountModal');
  const closeEls=modal? modal.querySelectorAll('[data-close],[data-cancel]') : [];
  const openModal=()=>{
    if(!modal) return;
    modal.classList.add('is-open');
    document.body.classList.add('modal-open');
    // focus first input after open
    setTimeout(()=>{
      const first=form && form.querySelector('input');
      if(first) first.focus();
    },10);
  };
  const closeModal=()=>{
    if(!modal) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    const home=document.getElementById('home');
    if(home) home.scrollIntoView({behavior:'smooth',block:'start'});
  };

  accountLinks.forEach(l=>{
    l.addEventListener('click',e=>{ e.preventDefault(); openModal(); });
  });
  closeEls.forEach(el=>el.addEventListener('click',closeModal));
  if(modal){
    modal.addEventListener('click',e=>{ if(e.target.matches('.modal__backdrop')) closeModal(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&& modal.classList.contains('is-open')) closeModal(); });
  }

  if(form){
    form.addEventListener('submit',e=>{ e.preventDefault(); saveProfile(); closeModal(); });
    form.addEventListener('reset',()=>{
      localStorage.removeItem(STORAGE_KEY);
      avatarImg.removeAttribute('src');
      displayName.textContent='Your name';
      displayEmail.textContent='you@example.com';
    });
  }

  loadProfile();

  // Authentication functions
  function checkAuthStatus() {
    const token = localStorage.getItem('userToken');
    const userEmail = localStorage.getItem('userEmail');
    
    if (token && userEmail) {
      // User is logged in
      accountLink.style.display = 'block';
      loginLink.style.display = 'none';
      // Hide header logout; we use the one inside profile
      if (logoutLink) logoutLink.style.display = 'none';
      
      // Update account link text to User Profile
      accountLink.textContent = 'User Profile';
    } else {
      // User is not logged in
      accountLink.style.display = 'none';
      loginLink.style.display = 'block';
      if (logoutLink) logoutLink.style.display = 'none';
    }
  }

  // Logout function
  function logout() {
    localStorage.removeItem('userToken');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    localStorage.removeItem('rememberMe');
    
    // Clear profile data
    localStorage.removeItem('spower.profile.v1');
    
    checkAuthStatus();
    
    // Redirect to home or show login
    if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
      window.location.reload();
    } else {
      window.location.href = 'index.html';
    }
  }

  // Logout event listener
  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }

  // Logout inside profile modal
  if (logoutInProfileBtn) {
    logoutInProfileBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }

  // Check authentication status on page load
  checkAuthStatus();

  // Contact form submission
  const contactForm = document.querySelector('.contact-form');
  if(contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(contactForm);
      const data = {
        name: formData.get('name') || contactForm.querySelector('input[type="text"]').value,
        email: formData.get('email') || contactForm.querySelector('input[type="email"]').value,
        message: formData.get('message') || contactForm.querySelector('textarea').value
      };
      
      try {
        const response = await fetch(`${API_BASE_URL}/contact`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data)
        });
        
        if(response.ok) {
          alert('Message sent successfully!');
          contactForm.reset();
        } else {
          throw new Error('Failed to send message');
        }
      } catch(error) {
        console.error('Error sending message:', error);
        alert('Failed to send message. Please try again.');
      }
    });
  }

  // Weather modal wiring
  const weatherModal=document.getElementById('weatherModal');
  const weatherLinks=document.querySelectorAll('a[href="#weather"]');
  const weatherCloseEls=weatherModal? weatherModal.querySelectorAll('[data-close],[data-cancel]') : [];
  const openWeather=()=>{ if(!weatherModal) return; weatherModal.classList.add('is-open'); document.body.classList.add('modal-open'); };
  const closeWeather=()=>{ if(!weatherModal) return; weatherModal.classList.remove('is-open'); document.body.classList.remove('modal-open'); document.getElementById('home').scrollIntoView({behavior:'smooth'}); };
  weatherLinks.forEach(l=>l.addEventListener('click',e=>{e.preventDefault(); openWeather();}));
  weatherCloseEls.forEach(el=>el.addEventListener('click',closeWeather));
  if(weatherModal){
    weatherModal.addEventListener('click',e=>{ if(e.target.matches('.modal__backdrop')) closeWeather(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&& weatherModal.classList.contains('is-open')) closeWeather(); });
  }

  // Weather search and geolocation
  const searchForm=document.getElementById('weatherSearch');
  const queryInput=document.getElementById('weatherQuery');
  const resultsEl=document.getElementById('weatherResults');
  const useMyLocationBtn=document.getElementById('useMyLocation');

  const geocodeCity=async(query)=>{
    const url=`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const res=await fetch(url);
    const data=await res.json();
    if(!data.results || !data.results.length) throw new Error('Place not found');
    const c=data.results[0];
    return {lat:c.latitude, lon:c.longitude, name:`${c.name}, ${c.country}`};
  };

  const fetchWeather=async({lat,lon,name})=>{
    const params=new URLSearchParams({
      latitude:String(lat),
      longitude:String(lon),
      current:"temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,cloud_cover,wind_speed_10m",
      hourly:"temperature_2m,precipitation_probability,rain,cloud_cover,wind_speed_10m",
      daily:"temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      timezone:"auto"
    });
    const url=`https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    const res=await fetch(url);
    const wx=await res.json();
    renderWeather({name, wx});
  };

  const renderWeather=({name,wx})=>{
    const cur=wx.current;
    const daily=wx.daily;
    const hourly=wx.hourly;
    resultsEl.innerHTML=`
      <div class="weather__summary">
        <div class="weather__card">
          <h4>${name}</h4>
          <div style="font-size:40px;font-weight:700">${Math.round(cur.temperature_2m)}°C</div>
          <div class="weather__grid" style="margin-top:10px">
            <div class="weather__metric"><strong>Feels</strong><div>${Math.round(cur.apparent_temperature)}°C</div></div>
            <div class="weather__metric"><strong>Humidity</strong><div>${cur.relative_humidity_2m}%</div></div>
            <div class="weather__metric"><strong>Wind</strong><div>${Math.round(cur.wind_speed_10m)} km/h</div></div>
          </div>
        </div>
        <div class="weather__card">
          <h4>3‑Day Forecast</h4>
          <div class="weather__grid">
            ${daily.time.slice(0,3).map((t,i)=>{
              const max=daily.temperature_2m_max[i];
              const min=daily.temperature_2m_min[i];
              const pop=daily.precipitation_probability_max[i];
              const date=new Date(t);
              const day=date.toLocaleDateString(undefined,{weekday:'short'});
              return `<div class="weather__metric"><strong>${day}</strong><div>${Math.round(max)}° / ${Math.round(min)}°</div><small>Rain ${pop??0}%</small></div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  };

  const handleSearch=async(q)=>{
    try{
      resultsEl.innerHTML='<div class="weather__placeholder">Loading...</div>';
      const loc=await geocodeCity(q);
      await fetchWeather(loc);
    }catch(err){
      resultsEl.innerHTML=`<div class="weather__placeholder">${err.message||'Failed to load weather'}</div>`;
    }
  };

  if(searchForm){
    searchForm.addEventListener('submit',e=>{ e.preventDefault(); const q=queryInput.value.trim(); if(q) handleSearch(q); });
  }
  if(useMyLocationBtn){
    useMyLocationBtn.addEventListener('click',async()=>{
      if(!navigator.geolocation){ resultsEl.innerHTML='<div class="weather__placeholder">Geolocation not supported.</div>'; return; }
      resultsEl.innerHTML='<div class="weather__placeholder">Getting your location…</div>';
      navigator.geolocation.getCurrentPosition(async(pos)=>{
        const lat=pos.coords.latitude; const lon=pos.coords.longitude;
        await fetchWeather({lat,lon,name:'Current location'});
      },(err)=>{
        resultsEl.innerHTML='<div class="weather__placeholder">Permission denied. Try search instead.</div>';
      },{enableHighAccuracy:true,timeout:10000});
    });
  }

  // Chatbot widget
  const chatbotToggle = document.getElementById('chatbotToggle');
  const chatbotPanel = document.getElementById('chatbotPanel');
  const chatbotClose = document.getElementById('chatbotClose');
  const chatbotForm = document.getElementById('chatbotForm');
  const chatbotInput = document.getElementById('chatbotInput');
  const chatbotMessages = document.getElementById('chatbotMessages');
  const chatbotToast = document.getElementById('chatbotToast');
  const chatbotCameraBtn = document.getElementById('chatbotCameraBtn');
  const chatbotCamMenu = document.getElementById('chatbotCamMenu');
  const chatbotOpenCam = document.getElementById('chatbotOpenCam');
  const chatbotUploadBtn = document.getElementById('chatbotUpload');
  const chatbotFile = document.getElementById('chatbotFile');
  const chatbotCamera = document.getElementById('chatbotCamera');
  const chatbotVideo = document.getElementById('chatbotVideo');
  const chatbotCapture = document.getElementById('chatbotCapture');
  const chatbotCloseCam = document.getElementById('chatbotCloseCam');
  let chatbotStream;

  function setChatOpen(open){
    if(!chatbotPanel || !chatbotToggle) return;
    chatbotPanel.style.display = open ? 'block' : 'none';
    chatbotToggle.setAttribute('aria-expanded', String(open));
    chatbotPanel.setAttribute('aria-hidden', String(!open));
    if(open && chatbotInput){ chatbotInput.focus(); }
  }

  function appendMessage(role, text){
    if(!chatbotMessages) return;
    const wrap = document.createElement('div');
    wrap.className = `msg ${role}`;
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;
    wrap.appendChild(bubble);
    chatbotMessages.appendChild(wrap);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
  }

  function showToast(msg){
    if(!chatbotToast) return;
    chatbotToast.textContent = msg;
    chatbotToast.style.display = 'block';
    setTimeout(()=>{ chatbotToast.style.display = 'none'; }, 1200);
  }

  if(chatbotToggle){
    chatbotToggle.addEventListener('click',()=>{
      const open = chatbotPanel && chatbotPanel.style.display !== 'block';
      setChatOpen(open);
      if(open && chatbotMessages && !chatbotMessages.dataset.greeted){
        chatbotMessages.dataset.greeted = '1';
        appendMessage('bot', 'Namaste! I am your Farmer Assistant. Ask about seeds, soil, fertilizer, pests, disease, watering, or harvesting.');
      }
    });
  }
  if(chatbotClose){ chatbotClose.addEventListener('click',()=>{ setChatOpen(false); try{ localStorage.setItem('spower.chatbot.seen','1'); }catch(_){} }); }

  if(chatbotForm && chatbotInput){
    chatbotForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const text = chatbotInput.value.trim();
      if(!text) return;
      appendMessage('user', text);
      chatbotInput.value = '';
      appendMessage('bot', 'Thinking…');
      try{
        const res = await fetch(`${API_BASE_URL.replace(/\/$/,'')}/chat`,{
          method:'POST',
          headers:{ 'Content-Type':'application/json' },
          body: JSON.stringify({ message: text })
        });
        const data = await res.json();
        // replace last 'Thinking…'
        const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
        if(last){ last.textContent = data.reply || 'Sorry, I do not have an answer.'; }
      }catch(err){
        const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
        if(last){ last.textContent = 'Network error. Please try again.'; }
      }
    });
  }

  // Auto-open chatbot on first visit, then remember
  try{
    const seen = localStorage.getItem('spower.chatbot.seen') === '1';
    if(!seen && chatbotPanel && chatbotToggle){
      setChatOpen(true);
      if(chatbotMessages && !chatbotMessages.dataset.greeted){
        chatbotMessages.dataset.greeted = '1';
        appendMessage('bot', 'Namaste! I am your Farmer Assistant. Ask about seeds, soil, fertilizer, pests, disease, watering, or harvesting.');
      }
      localStorage.setItem('spower.chatbot.seen','1');
    }
  }catch(_){}

  // Camera handlers
  async function openCamera(){
    try{
      if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
        appendMessage('bot','Camera not supported in this browser.');
        return;
      }
      chatbotStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode:'environment' }, audio:false });
      if(chatbotVideo){ chatbotVideo.srcObject = chatbotStream; }
      if(chatbotCamera){ chatbotCamera.style.display = 'block'; }
    }catch(err){
      appendMessage('bot','Unable to access camera. Please grant permission.');
    }
  }
  function closeCamera(){
    if(chatbotCamera){ chatbotCamera.style.display = 'none'; }
    if(chatbotStream){ chatbotStream.getTracks().forEach(t=>t.stop()); chatbotStream = undefined; }
  }
  function dataUrlToFile(dataUrl, fileName){
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length; const u8arr = new Uint8Array(n);
    while(n--){ u8arr[n] = bstr.charCodeAt(n); }
    try { return new File([u8arr], fileName, { type: mime }); } catch(_){ return new Blob([u8arr], { type: mime }); }
  }
  function appendImage(role, src){
    const wrap = document.createElement('div');
    wrap.className = `msg ${role}`;
    const img = document.createElement('img');
    img.src = src; img.alt = 'Captured crop image';
    img.style.maxWidth = '70%'; img.style.borderRadius = '8px'; img.style.border = '1px solid #475569';
    wrap.appendChild(img);
    chatbotMessages.appendChild(wrap);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
  }

  // Camera menu toggle bottom-left
  function toggleCamMenu(show){ if(!chatbotCamMenu) return; chatbotCamMenu.style.display = show ? 'block' : 'none'; }
  if(chatbotCameraBtn){
    chatbotCameraBtn.addEventListener('click', (e)=>{
      e.stopPropagation();
      const isOpen = chatbotCamMenu && chatbotCamMenu.style.display === 'block';
      toggleCamMenu(!isOpen);
    });
    document.addEventListener('click', (e)=>{
      const within = chatbotCamMenu && (chatbotCamMenu.contains(e.target) || chatbotCameraBtn.contains(e.target));
      if(!within) toggleCamMenu(false);
    });
  }
  if(chatbotOpenCam){ chatbotOpenCam.addEventListener('click', ()=>{ toggleCamMenu(false); openCamera(); }); }
  if(chatbotUploadBtn && chatbotFile){
    chatbotUploadBtn.addEventListener('click', ()=>{ toggleCamMenu(false); chatbotFile.click(); });
    chatbotFile.addEventListener('change', async ()=>{
      const file = chatbotFile.files && chatbotFile.files[0];
      if(!file) return;
      // Preview
      const reader = new FileReader();
      reader.onload = async ()=>{
        const dataUrl = reader.result;
        appendImage('user', dataUrl);
        appendMessage('bot','Uploading…');
        try{
          const form = new FormData();
          form.append('image', file, file.name || 'upload.jpg');
          const uploadRes = await fetch(`${API_BASE_URL.replace(/\/$/,'')}/upload`, { method:'POST', body: form });
          const uploadData = await uploadRes.json();
          const imageUrl = uploadData.url || '';
          const res = await fetch(`${API_BASE_URL.replace(/\/$/,'')}/chat`,{
            method:'POST', headers:{ 'Content-Type':'application/json' },
            body: JSON.stringify({ message: 'Please analyze this crop image for likely pest, disease, or nutrient issues and provide next steps.', imageUrl })
          });
          const data = await res.json();
          const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
          if(last){ last.textContent = data.reply || 'Sorry, I could not analyze the image.'; }
        }catch(err){
          const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
          if(last){ last.textContent = 'Upload failed. Please try again.'; }
        }
      };
      reader.readAsDataURL(file);
      // reset input so same file can be selected again later
      chatbotFile.value = '';
    });
  }
  if(chatbotCloseCam){ chatbotCloseCam.addEventListener('click', closeCamera); }
  if(chatbotCapture){
    chatbotCapture.addEventListener('click', async ()=>{
      if(!chatbotVideo) return;
      const canvas = document.createElement('canvas');
      const vw = chatbotVideo.videoWidth || 640; const vh = chatbotVideo.videoHeight || 480;
      canvas.width = vw; canvas.height = vh;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(chatbotVideo, 0, 0, vw, vh);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      appendImage('user', dataUrl);
      closeCamera();
      appendMessage('bot','Image captured. Analyzing…');
      try{
        const form = new FormData();
        const file = dataUrlToFile(dataUrl, 'crop.jpg');
        form.append('image', file, 'crop.jpg');
        const uploadRes = await fetch(`${API_BASE_URL.replace(/\/$/,'')}/upload`, { method:'POST', body: form });
        const uploadData = await uploadRes.json();
        const imageUrl = uploadData.url || '';
        // Send a hint to chat about the image
        const res = await fetch(`${API_BASE_URL.replace(/\/$/,'')}/chat`,{
          method:'POST', headers:{ 'Content-Type':'application/json' },
          body: JSON.stringify({ message: 'Please analyze this crop image for likely pest, disease, or nutrient issues and provide next steps.', imageUrl })
        });
        const data = await res.json();
        const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
        if(last){ last.textContent = data.reply || 'Sorry, I could not analyze the image.'; }
      }catch(err){
        const last = chatbotMessages.querySelector('.msg.bot:last-child .bubble');
        if(last){ last.textContent = 'Upload failed. Please try again.'; }
      }
    });
  }
});












    // Example dataset (add more crops for pagination demo)
    



    const crops = [
  // 🌾 Rabi - Food Crops
  { 
    name: "Wheat", type: "Rabi", category: "Food", 
    image: "https://www.bing.com/th/id/OIP.ongFydGgJk9z27hExkw79QHaEo?w=250&h=211&c=8&rs=1&qlt=70&o=7&cb=thws5&dpr=1.5&pid=3.1&rm=3", 
    sowingMonth: "November - December", harvestingMonth: "March - April", 
    growsteps: "Ploughing → Sowing → Irrigation → Weeding", 
    harvestprocessing: "Threshing & Cleaning", yield: "20-25 quintals/acre",
    waterSchedule: [
      "1st irrigation: 20-25 days after sowing",
      "2nd irrigation: 45-50 days (tillering stage)",
      "3rd irrigation: 70-75 days (jointing stage)",
      "4th irrigation: 90-95 days (flowering stage)",
      "5th irrigation: 110-115 days (grain filling)"
    ],
    seeds: "40-50 kg/acre", temp: "10-25°C", duration: "120-150 days"
  },
  { 
    name: "Barley", type: "Rabi", category: "Food", 
    image: "https://www.bing.com/th/id/OIP.-UjwP1IvJ-HpSZlZ_cGlxAHaFH?w=268&h=211&c=8&rs=1&qlt=70&o=7&cb=thws5&dpr=1.5&pid=3.1&rm=3", 
    sowingMonth: "November", harvestingMonth: "March", 
    growsteps: "Soil prep → Sowing → Irrigation", 
    harvestprocessing: "Threshing", yield: "15-20 quintals/acre",
    waterSchedule: [
      "1st irrigation: 25 days after sowing",
      "2nd irrigation: 50 days (tillering stage)",
      "3rd irrigation: 75 days (booting stage)",
      "4th irrigation: 100 days (milky stage)"
    ],
    seeds: "35-40 kg/acre", temp: "12-25°C", duration: "120-140 days"
  },
  { 
    name: "Chickpea (Gram)", type: "Rabi", category: "Food", 
    image: "https://www.bing.com/th/id/OIP.N3tL0XCmsu8Ciok15nS-BgHaFs?w=275&h=211&c=8&rs=1&qlt=70&o=7&cb=thws5&dpr=1.5&pid=3.1&rm=3", 
    sowingMonth: "October - November", harvestingMonth: "March", 
    growsteps: "Soil prep → Sowing → Weeding → Irrigation", 
    harvestprocessing: "Threshing", yield: "8-10 quintals/acre",
    waterSchedule: [
      "1st irrigation: 30 days after sowing",
      "2nd irrigation: 60 days (flowering stage)",
      "3rd irrigation: 90 days (pod filling stage)"
    ],
    seeds: "30-35 kg/acre", temp: "10-30°C", duration: "120-150 days"
  },
  { 
    name: "Pea", type: "Rabi", category: "Food", 
    image: "https://th.bing.com/th/id/OIP.KpR7Sao9QjWjEmcyDhp0dgHaE7?w=227&h=180&c=7&r=0&o=7&dpr=1.5&pid=1.7&rm=3", 
    sowingMonth: "October - November", harvestingMonth: "February - March", 
    growsteps: "Soil prep → Sowing → Irrigation → Harvesting", 
    harvestprocessing: "Shelling", yield: "10-12 quintals/acre",
    waterSchedule: [
      "1st irrigation: 25 days after sowing",
      "2nd irrigation: 55 days (flowering stage)",
      "3rd irrigation: 85 days (pod filling)"
    ],
    seeds: "20-25 kg/acre", temp: "12-22°C", duration: "110-130 days"
  },
  { 
    name: "lentil (masoor)", type: "Rabi", category: "Food", 
    image: "https://th.bing.com/th/id/OIP.xYG-j_-ckHmSnYX0eAwjYAHaLH?w=89&h=89&c=1&rs=1&qlt=70&r=0&o=7&dpr=1.5&pid=InlineBlock&rm=35", 
    sowingMonth: "October - November", harvestingMonth: "March", 
    growsteps: "Ploughing → Sowing → Weeding → Irrigation", 
    harvestprocessing: "Threshing", yield: "6-8 quintals/acre",
    waterSchedule: [
      "1st irrigation: 25-30 days after sowing",
      "2nd irrigation: 60-65 days (flowering)",
      "3rd irrigation: 90 days (pod setting)"
    ],
    seeds: "25-30 kg/acre", temp: "10-25°C", duration: "120-140 days"
  },

  // 🌻 Rabi - Oilseed Crops
  { 
    name: "Mustard", type: "Rabi", category: "Oilseed", 
    image: "data:image/webp;base64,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", 
    sowingMonth: "October - November", harvestingMonth: "February - March", 
    growsteps: "Soil prep → Sowing → Irrigation → Weeding", 
    harvestprocessing: "Threshing & Oil extraction", yield: "6-8 quintals/acre",
    waterSchedule: [
      "1st irrigation: 25-30 days after sowing",
      "2nd irrigation: 50-55 days (flowering)",
      "3rd irrigation: 80-85 days (pod filling)"
    ],
    seeds: "4-6 kg/acre", temp: "10-25°C", duration: "120-135 days"
  },
  { 
    name: "Linseed", type: "Rabi", category: "Oilseed", 
    image: "data:image/webp;base64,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", 
    sowingMonth: "October - November", harvestingMonth: "March", 
    growsteps: "Soil prep → Sowing → Weeding → Irrigation", 
    harvestprocessing: "Threshing & Oil extraction", yield: "5-7 quintals/acre",
    waterSchedule: [
      "1st irrigation: 25-30 days after sowing",
      "2nd irrigation: 55-60 days (flowering)"
    ],
    seeds: "10-12 kg/acre", temp: "8-25°C", duration: "120-140 days"
  },
 
// ☕ Cash Crops
{ 
  name: "Sugarcane", type: "Annual", category: "Cash", 
  image: "https://m.media-amazon.com/images/I/81eT6S8SdAL._UF350,350_QL80_.jpg", 
  sowingMonth: "February - March", harvestingMonth: "November - December (next year)", 
  growsteps: "Set planting → Irrigation → Earthing → Harvesting", 
  harvestprocessing: "Crushing → Juice extraction", yield: "350-400 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-12 days, critical at tillering and grand growth stage"
  ],
  seeds: "30-40 quintals cane setts/acre", temp: "20-30°C", duration: "300-365 days"
},
{ 
  name: "Cotton", type: "Kharif", category: "Cash", 
  image: "https://rukminim2.flixcart.com/image/480/640/xif0q/plant-seed/i/k/s/14-cotton-seeds-cotton-seeds-hybrid-cotton-seeds-for-planting-original-imagrnp29yqyceqr.jpeg?q=90", 
  sowingMonth: "June - July", harvestingMonth: "October - January", 
  growsteps: "Seed sowing → Flowering → Boll formation → Harvesting", 
  harvestprocessing: "Picking → Ginning", yield: "8-10 quintals/acre lint",
  waterSchedule: [
    "Irrigation every 15-20 days, especially at flowering and boll formation"
  ],
  seeds: "2-3 kg/acre (hybrid)", temp: "20-30°C", duration: "150-180 days"
},

// 🥔 Vegetables
{ 
  name: "Potato", type: "Rabi", category: "Food", 
  image: "https://5.imimg.com/data5/NO/TP/MY-61022057/potato-seed-500x500.jpg", 
  sowingMonth: "October - November", harvestingMonth: "February - March", 
  growsteps: "Tuber planting → Earthing → Irrigation", 
  harvestprocessing: "Uprooting → Cleaning → Storage", yield: "80-100 quintals/acre",
  waterSchedule: [
    "1st irrigation: 20-25 days after planting",
    "Subsequent irrigations every 10-12 days"
  ],
  seeds: "8-10 quintals seed tubers/acre", temp: "15-20°C", duration: "100-120 days"
},
{ 
  name: "Onion", type: "Rabi", category: "Food", 
  image: "https://vgrgardens.com/wp-content/uploads/2024/11/yellow-onion-seed-500x500-1.webp", 
  sowingMonth: "October - November", harvestingMonth: "March - April", 
  growsteps: "Nursery raising → Transplanting → Irrigation", 
  harvestprocessing: "Pulling bulbs → Drying → Grading", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 8-10 days"
  ],
  seeds: "8-10 kg/acre", temp: "15-25°C", duration: "120-140 days"
},
{ 
  name: "Tomato", type: "Rabi/Kharif", category: "Food", 
  image: "https://unwins.co.uk/cdn/shop/products/unwins-tomato-seeds-2_ec9f089a-c6e0-4609-a122-b4504e180bee.jpg?crop=center&height=750&v=1675199061&width=750", 
  sowingMonth: "October - November", harvestingMonth: "January - February", 
  growsteps: "Nursery raising → Transplanting → Irrigation", 
  harvestprocessing: "Plucking fruits → Grading", yield: "150-200 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "50-60 g/acre", temp: "20-25°C", duration: "100-120 days"
},
{ 
  name: "Brinjal (Eggplant)", type: "Kharif", category: "Food", 
  image: "https://tiimg.tistatic.com/fp/3/007/867/fresh-naturally-sweet-numerous-nutrients-control-blood-sugar-brinjal-seed-494.jpg", 
  sowingMonth: "June - July", harvestingMonth: "October - November", 
  growsteps: "Nursery raising → Transplanting → Irrigation", 
  harvestprocessing: "Plucking fruits → Grading", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "200-250 g/acre", temp: "20-30°C", duration: "120-150 days"
},

// 🥒 Gourds
{ 
  name: "Bitter Gourd", type: "Kharif", category: "Food", 
  image: "https://www.shutterstock.com/image-photo/heap-bitter-gourd-melon-seeds-600nw-2191863435.jpg", 
  sowingMonth: "June - July", harvestingMonth: "September - October", 
  growsteps: "Seed sowing → Staking → Irrigation", 
  harvestprocessing: "Plucking fruits → Grading", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-12 days"
  ],
  seeds: "1-1.5 kg/acre", temp: "20-30°C", duration: "90-100 days"
},
{ 
  name: "Bottle Gourd", type: "Kharif", category: "Food", 
  image: "https://beejwala.com/cdn/shop/files/FullSizeRender_679412a6-6c33-44bd-a525-f940e7fe3773_1200x.heic?v=1735804654", 
  sowingMonth: "June - July", harvestingMonth: "September - October", 
  growsteps: "Seed sowing → Staking → Irrigation", 
  harvestprocessing: "Plucking fruits → Grading", yield: "80-90 quintals/acre",
  waterSchedule: [
    "Irrigation every 8-10 days"
  ],
  seeds: "1-1.2 kg/acre", temp: "20-30°C", duration: "80-90 days"
},
{ 
  name: "Cucumber", type: "Zaid", category: "Food", 
  image: "https://cdn.shopaccino.com/adfs/products/cucumber-seeds-511441_m.jpg?v=599", 
  sowingMonth: "February - March", harvestingMonth: "May - June", 
  growsteps: "Seed sowing → Irrigation → Staking", 
  harvestprocessing: "Plucking fruits → Washing", yield: "70-80 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "1-1.2 kg/acre", temp: "20-25°C", duration: "75-90 days"
},

// 🍎 More Fruits
{ 
  name: "Apple", type: "Rabi", category: "Cash", 
  image: "https://m.media-amazon.com/images/I/81EcDOiiP7L.jpg", 
  sowingMonth: "December - January (planting)", harvestingMonth: "August - October", 
  growsteps: "Planting → Irrigation → Pruning → Fertilization", 
  harvestprocessing: "Plucking → Grading → Storage", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 15-20 days during dry spells"
  ],
  seeds: "Saplings (100-120/acre)", temp: "10-20°C", duration: "3-5 years (first harvest)"
},
{ 
  name: "Grapes", type: "Rabi", category: "Cash", 
  image: "https://5.imimg.com/data5/SELLER/Default/2020/9/UC/QQ/CS/1593470/grape-seeds.jpg", 
  sowingMonth: "January - February (planting)", harvestingMonth: "March - April", 
  growsteps: "Planting → Training vines → Irrigation → Pruning", 
  harvestprocessing: "Plucking bunches → Grading → Packing", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-15 days"
  ],
  seeds: "Cuttings/Saplings (200-300/acre)", temp: "20-30°C", duration: "2-3 years (first harvest)"
},
{ 
  name: "Pineapple", type: "Kharif", category: "Cash", 
  image: "https://5.imimg.com/data5/WQ/TQ/MY-15555102/pineapple-seeds-500x500.jpg", 
  sowingMonth: "June - July", harvestingMonth: "12-18 months after planting", 
  growsteps: "Sucker planting → Weeding → Irrigation", 
  harvestprocessing: "Cutting fruits → Grading → Packing", yield: "70-80 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days in dry season"
  ],
  seeds: "Suckers (8000-10000/acre)", temp: "22-30°C", duration: "365-450 days"
},
// 🌾 More Cereals & Pulses
{ 
  name: "Maize (Corn)", type: "Kharif", category: "Food", 
  image:"https://media.istockphoto.com/id/184375979/photo/corn.jpg?s=612x612&w=0&k=20&c=HW89zx4bv1KnquOQHy-EIcaMavgaS3AsUw--9d-aJoE=",
  harvestprocessing: "Cob picking → Drying", yield: "20-25 quintals/acre",
  waterSchedule: [
    "1st irrigation: 20-25 days after sowing",
    "2nd irrigation: 45 days (knee-high stage)",
    "3rd irrigation: 65 days (flowering)",
    "4th irrigation: 85 days (grain filling)"
  ],
  seeds: "8-10 kg/acre", temp: "20-30°C", duration: "100-120 days"
},
{ 
  name: "Pigeon Pea (Arhar)", type: "Kharif", category: "Pulse", 
  image: "https://www.shutterstock.com/image-photo/organic-pigeon-pea-seed-closeup-260nw-1400871593.jpg", 
  sowingMonth: "June - July", harvestingMonth: "January - February", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod plucking → Drying → Threshing", yield: "6-8 quintals/acre",
  waterSchedule: [
    "Irrigation every 20-25 days in dry conditions"
  ],
  seeds: "10-12 kg/acre", temp: "25-30°C", duration: "150-180 days"
},
{ 
  name: "Black Gram (Urad)", type: "Kharif", category: "Pulse", 
  image:"https://static.vecteezy.com/system/resources/thumbnails/002/865/011/small_2x/urad-dal-black-gram-vigna-mungo-on-white-background-photo.jpg",
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod plucking → Drying → Threshing", yield: "4-6 quintals/acre",
  waterSchedule: [
    "Irrigation at pod formation stage"
  ],
  seeds: "8-10 kg/acre", temp: "25-30°C", duration: "80-100 days"
},
{ 
  name: "Green Gram (Moong)", type: "Zaid/Kharif", category: "Pulse", 
  image: "https://blog.agribegri.com/public/blog_images/green-gram-seed-germination-time-period-process-600x400.jpg", 
  sowingMonth: "March - April / June - July", harvestingMonth: "June / September", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod plucking → Drying → Threshing", yield: "5-7 quintals/acre",
  waterSchedule: [
    "Light irrigation at flowering and pod filling stage"
  ],
  seeds: "8-10 kg/acre", temp: "25-30°C", duration: "65-80 days"
},
{ 
  name: "Chickpea (Gram)", type: "Rabi", category: "Pulse", 
  image: "https://plantix.net/en/library/assets/custom/crop-images/chickpea.jpeg", 
  sowingMonth: "October - November", harvestingMonth: "March - April", 
  growsteps: "Ploughing → Sowing → Weeding", 
  harvestprocessing: "Pod plucking → Drying → Threshing", yield: "8-10 quintals/acre",
  waterSchedule: [
    "1st irrigation: 30-35 days after sowing",
    "2nd irrigation: 60 days (flowering)",
    "3rd irrigation: 90 days (pod filling)"
  ],
  seeds: "25-30 kg/acre", temp: "15-25°C", duration: "120-150 days"
},

// 🌰 More Oilseeds
{ 
  name: "Soybean", type: "Kharif", category: "Oilseed", 
  image: "https://thumbs.dreamstime.com/b/soybean-beans-background-seeds-food-raw-material-delicious-dishes-seed-bean-agricultural-product-158153493.jpg", 
  sowingMonth: "June - July", harvestingMonth: "October - November", 
  growsteps: "Sowing → Irrigation → Pod formation → Harvesting", 
  harvestprocessing: "Threshing → Cleaning", yield: "10-12 quintals/acre",
  waterSchedule: [
    "Irrigation every 20-25 days in dry season"
  ],
  seeds: "30-35 kg/acre", temp: "20-30°C", duration: "100-120 days"
},
{ 
  name: "Sunflower", type: "Rabi/Kharif", category: "Oilseed", 
  image: "https://media.gettyimages.com/id/73868606/photo/sunflower-seeds-close-up.jpg?s=612x612&w=gi&k=20&c=xrJIvtHivDH7PWHCYGX6wiHozE8EoKRRG-8znAM62no=", 
  sowingMonth: "January - February / June - July", harvestingMonth: "April / October", 
  growsteps: "Sowing → Irrigation → Flowering → Harvesting", 
  harvestprocessing: "Head cutting → Drying → Seed extraction", yield: "6-8 quintals/acre",
  waterSchedule: [
    "Irrigation at bud stage, flowering, and seed filling"
  ],
  seeds: "2-3 kg/acre", temp: "20-30°C", duration: "90-110 days"
},
{ 
  name: "Sesame (Til)", type: "Kharif", category: "Oilseed", 
  image: "https://plus.unsplash.com/premium_photo-1674654419404-667fcdd0fe13?fm=jpg&q=60&w=3000&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MXx8c2VzYW1lJTIwc2VlZHN8ZW58MHx8MHx8fDA%3D", 
  sowingMonth: "June - July", harvestingMonth: "September - October", 
  growsteps: "Sowing → Irrigation → Flowering → Harvesting", 
  harvestprocessing: "Cutting plants → Drying → Threshing", yield: "4-6 quintals/acre",
  waterSchedule: [
    "Light irrigation at flowering and pod filling stage"
  ],
  seeds: "2-3 kg/acre", temp: "25-30°C", duration: "80-90 days"
},

// 🥦 Vegetables
{ 
  name: "Cauliflower", type: "Rabi", category: "Food", 
  image: "https://media.istockphoto.com/id/1165352224/photo/cauliflower-seeds.jpg?s=612x612&w=0&k=20&c=oDHcA6PMuJeWPQGPTnjK7z9wbB2WiXor3SxGWiAwTQI=", 
  sowingMonth: "September - October", harvestingMonth: "January - February", 
  growsteps: "Nursery raising → Transplanting → Irrigation", 
  harvestprocessing: "Cutting curds → Cleaning", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "200-250 g/acre", temp: "15-20°C", duration: "90-120 days"
},
{ 
  name: "Cabbage", type: "Rabi", category: "Food", 
  image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT1RwVh_ardJHOyfaLtSosSt1gch4E4N53u-w&s", 
  sowingMonth: "September - October", harvestingMonth: "January - February", 
  growsteps: "Nursery raising → Transplanting → Irrigation", 
  harvestprocessing: "Cutting heads → Cleaning", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "200-250 g/acre", temp: "15-20°C", duration: "90-120 days"
},
{ 
  name: "Pea", type: "Rabi", category: "Food", 
  image: "https://5.imimg.com/data5/SELLER/Default/2022/10/EX/TF/NK/11660582/green-pea-seeds.jpg", 
  sowingMonth: "October - November", harvestingMonth: "February - March", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod plucking → Grading", yield: "40-50 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days"
  ],
  seeds: "20-25 kg/acre", temp: "10-20°C", duration: "100-120 days"
},

// 🍊 Fruits
{ 
  name: "Banana", type: "Annual", category: "Cash", 
  image: "https://5.imimg.com/data5/ANDROID/Default/2020/12/LC/VP/XQ/43357090/product-jpeg-500x500.jpg", 
  sowingMonth: "June - July", harvestingMonth: "10-12 months after planting", 
  growsteps: "Sucker planting → Irrigation → Fertilization → Harvesting", 
  harvestprocessing: "Cutting bunches → Cleaning → Packing", yield: "250-300 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "Suckers (1000-1200/acre)", temp: "20-30°C", duration: "300-365 days"
},
{ 
  name: "Mango", type: "Annual", category: "Cash", 
  image: "https://image.made-in-china.com/365f3j00FHlWiwcKiybs/Touchhealthy-Supply-Mango-Seeds-Mangifera-Indica-Seeds-Chito-Melon-Seeds.webp", 
  sowingMonth: "July - August (planting)", harvestingMonth: "April - June", 
  growsteps: "Sapling planting → Irrigation → Pruning → Fertilization", 
  harvestprocessing: "Plucking → Grading → Storage", yield: "80-100 quintals/acre (mature)", 
  waterSchedule: [
    "Irrigation every 15-20 days in dry season"
  ],
  seeds: "Saplings (80-100/acre)", temp: "25-35°C", duration: "3-5 years (first harvest)"
},
{ 
  name: "Papaya", type: "Annual", category: "Cash", 
  image: "https://static.toiimg.com/photo/111081136.cms", 
  sowingMonth: "June - July", harvestingMonth: "8-10 months after planting", 
  growsteps: "Seed sowing → Transplanting → Irrigation", 
  harvestprocessing: "Plucking fruits → Grading → Packing", yield: "150-200 quintals/acre",
  waterSchedule: [
    "Irrigation every 8-10 days"
  ],
  seeds: "200-250 g/acre", temp: "20-30°C", duration: "270-300 days"
},

// 🌿 Spices
{ 
  name: "Turmeric", type: "Kharif", category: "Cash", 
  image: "https://img1.exportersindia.com/final_catg_image/313661-1.jpg", 
  sowingMonth: "April - May", harvestingMonth: "January - February", 
  growsteps: "Rhizome planting → Earthing → Irrigation", 
  harvestprocessing: "Rhizome digging → Boiling → Drying", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days"
  ],
  seeds: "8-10 quintals rhizomes/acre", temp: "20-30°C", duration: "250-280 days"
},
{ 
  name: "Ginger", type: "Kharif", category: "Cash", 
  image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS6-K-KiJuk0qNNy3vOq4l7PQgpHCUEEClhCQ&s", 
  sowingMonth: "April - May", harvestingMonth: "December - January", 
  growsteps: "Rhizome planting → Earthing → Irrigation", 
  harvestprocessing: "Rhizome digging → Cleaning → Drying", yield: "60-80 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days"
  ],
  seeds: "6-8 quintals rhizomes/acre", temp: "20-30°C", duration: "200-250 days"
},

// 🌾 More Rabi & Kharif Food Crops
{ 
  name: "Oats", type: "Rabi", category: "Food", 
  image: "https://media.istockphoto.com/id/966513720/photo/the-concept-of-healthy-eating-whole-grains-of-oats-and-oat-spikelets.jpg?s=612x612&w=0&k=20&c=mmsDF_ld99Yvcgs7wygcT_7Lkx4vTqQQemFuwY_aTx4=",
  growsteps: "Soil prep → Sowing → Irrigation", 
  harvestprocessing: "Cutting → Threshing", yield: "15-20 quintals/acre",
  waterSchedule: [
    "Irrigation at tillering and heading stage"
  ],
  seeds: "25-30 kg/acre", temp: "10-20°C", duration: "120-140 days"
},

{ 
  name: "Sorghum (Jowar)", type: "Kharif", category: "Food", 
  image: "https://media.istockphoto.com/id/1262684430/photo/closeup-view-of-a-white-millet-jowar.jpg?s=612x612&w=0&k=20&c=HLyBy06EjbABKybUy1nIQTfxMLV1-s4xofGigOdd6dU=", 
  sowingMonth: "June - July", harvestingMonth: "October", 
  growsteps: "Sowing → Irrigation → Earthing → Harvesting", 
  harvestprocessing: "Cutting stalks → Threshing", yield: "12-15 quintals/acre",
  waterSchedule: [
    "Irrigation at booting and grain filling stage"
  ],
  seeds: "3-4 kg/acre", temp: "25-35°C", duration: "100-120 days"
},
{ 
  name: "Pearl Millet (Bajra)", type: "Kharif", category: "Food", 
  image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQkbaUTdyZfbOABO8bhNMA0L1eE2vGKVT5LVQ&s", 
  sowingMonth: "June - July", harvestingMonth: "September - October", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Ear cutting → Threshing", yield: "8-10 quintals/acre",
  waterSchedule: [
    "Irrigation at flowering and grain filling"
  ],
  seeds: "2-3 kg/acre", temp: "25-35°C", duration: "80-100 days"
},

// 🌱 Pulses
{ 
  name: "Lentil (Masoor)", type: "Rabi", category: "Pulse", 
  image: "https://onelifetoeat.com/wp-content/uploads/2010/04/brown-lentil-masoor-dal.jpg", 
  sowingMonth: "October - November", harvestingMonth: "March - April", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod harvesting → Drying → Threshing", yield: "6-8 quintals/acre",
  waterSchedule: [
    "Irrigation at flowering and pod filling"
  ],
  seeds: "20-25 kg/acre", temp: "10-25°C", duration: "110-140 days"
},
{ 
  name: "Kidney Beans (Rajma)", type: "Kharif", category: "Pulse", 
  image: "https://images.unsplash.com/photo-1625243436520-1372a94c84ab?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8S2lkbmV5JTIwQmVhbnMlMjBzZWVkc3xlbnwwfHwwfHx8MA%3D%3D", 
  sowingMonth: "June - July", harvestingMonth: "October - November", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Pod plucking → Drying", yield: "8-10 quintals/acre",
  waterSchedule: [
    "Irrigation every 15-20 days"
  ],
  seeds: "25-30 kg/acre", temp: "18-28°C", duration: "90-120 days"
},
{ 
  name: "Horse Gram", type: "Rabi", category: "Pulse", 
  image: "https://media.istockphoto.com/id/1075004540/photo/horse-gram-or-kulthi.webp?a=1&b=1&s=612x612&w=0&k=20&c=w20UCrs6mB-nuZj26Qta8k8CPxpKGdUXzOOgC-oqTsE=", 
  sowingMonth: "October - November", harvestingMonth: "January - February", 
  growsteps: "Sowing → Irrigation → Harvesting", 
  harvestprocessing: "Pod harvesting → Threshing", yield: "4-6 quintals/acre",
  waterSchedule: [
    "Rainfed; minimal irrigation needed"
  ],
  seeds: "8-10 kg/acre", temp: "20-30°C", duration: "90-100 days"
},

// 🌰 Oilseeds
{ 
  name: "Groundnut (Peanut)", type: "Kharif", category: "Oilseed", 
  image: "https://images.unsplash.com/photo-1646980720696-5520b992c129?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NHx8R3JvdW5kbnV0JTIwc2VlZHN8ZW58MHx8MHx8fDA%3D", 
  sowingMonth: "June - July", harvestingMonth: "October - November", 
  growsteps: "Sowing → Pegging → Irrigation → Harvesting", 
  harvestprocessing: "Pulling → Drying → Shelling", yield: "15-18 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days"
  ],
  seeds: "70-80 kg/acre", temp: "25-30°C", duration: "120-140 days"
},
{ 
  name: "Linseed (Flax)", type: "Rabi", category: "Oilseed", 
  image: "https://files.nccih.nih.gov/flaxseed-steven-foster-square.jpg", 
  sowingMonth: "October - November", harvestingMonth: "March - April", 
  growsteps: "Sowing → Irrigation → Weeding", 
  harvestprocessing: "Cutting plants → Threshing", yield: "4-6 quintals/acre",
  waterSchedule: [
    "Irrigation at flowering and seed filling"
  ],
  seeds: "10-12 kg/acre", temp: "12-25°C", duration: "120-140 days"
},

// 🍅 Vegetables
{ 
  name: "Tomato", type: "Rabi/Kharif", category: "Food", 
  image: "https://5.imimg.com/data5/BB/PF/MY-9799131/tomato-seeds.jpg", 
  sowingMonth: "July - August / October - November", harvestingMonth: "October - December / February - March", 
  growsteps: "Nursery → Transplanting → Irrigation → Harvesting", 
  harvestprocessing: "Plucking → Grading", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 7-10 days"
  ],
  seeds: "80-100 g/acre", temp: "20-25°C", duration: "90-120 days"
},
{ 
  name: "Brinjal (Eggplant)", type: "Rabi/Kharif", category: "Food", 
  image: "https://gachwala.in/wp-content/uploads/2022/07/516zwLx-WhL._SX569_.jpg", 
  sowingMonth: "July - August / October - November", harvestingMonth: "October - December / February - March", 
  growsteps: "Nursery → Transplanting → Irrigation → Harvesting", 
  harvestprocessing: "Plucking → Grading", yield: "120-150 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-12 days"
  ],
  seeds: "100-120 g/acre", temp: "20-30°C", duration: "110-140 days"
},
{ 
  name: "Onion", type: "Rabi/Kharif", category: "Food", 
  image: "https://vgrgardens.com/wp-content/uploads/2024/11/yellow-onion-seed-500x500-1.webp", 
  sowingMonth: "October - November / February - March", harvestingMonth: "March - April / June - July", 
  growsteps: "Nursery → Transplanting → Irrigation", 
  harvestprocessing: "Bulb digging → Drying → Storage", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-12 days"
  ],
  seeds: "4-5 kg/acre", temp: "15-25°C", duration: "110-120 days"
},
{ 
  name: "Garlic", type: "Rabi", category: "Food", 
  image: "https://www.houseofrasda.com/cdn/shop/products/Kashmiri_Garlic_Single_Clove_Lahsun.png?v=1745910037", 
  sowingMonth: "October - November", harvestingMonth: "March - April", 
  growsteps: "Clove planting → Irrigation → Harvesting", 
  harvestprocessing: "Bulb pulling → Drying → Storage", yield: "60-80 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days"
  ],
  seeds: "60-80 kg/acre", temp: "12-20°C", duration: "140-150 days"
},

// 🍌 More Fruits
{ 
  name: "Guava", type: "Annual", category: "Cash", 
  image: "https://agribegri.com/productimage/d73d1c1f545afaea0ba2614525a80f2b-02-04-19-10-30-17.webp", 
  sowingMonth: "July - August", harvestingMonth: "November - February", 
  growsteps: "Sapling planting → Irrigation → Pruning → Fertilization", 
  harvestprocessing: "Fruit plucking → Grading", yield: "100-120 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-12 days in dry season"
  ],
  seeds: "Saplings (100-120/acre)", temp: "20-30°C", duration: "3-4 years (first harvest)"
},
{ 
  name: "Pomegranate", type: "Annual", category: "Cash", 
  image: "https://plus.unsplash.com/premium_photo-1725997401441-0183a32adce4?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTN8fFBvbWVncmFuYXRlJTIwc2VlZHN8ZW58MHx8MHx8fDA%3D", 
  sowingMonth: "July - August", harvestingMonth: "October - December", 
  growsteps: "Sapling planting → Irrigation → Pruning", 
  harvestprocessing: "Fruit plucking → Cleaning", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 10-15 days in dry season"
  ],
  seeds: "Saplings (80-100/acre)", temp: "20-35°C", duration: "3-4 years (first harvest)"
},
{ 
  name: "Apple", type: "Annual", category: "Cash", 
  image: "https://images.unsplash.com/photo-1596367469021-bf35419a3e20?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8YXBwbGUlMjBzZWVkc3xlbnwwfHwwfHx8MA%3D%3D", 
  sowingMonth: "February - March", harvestingMonth: "September - October", 
  growsteps: "Sapling planting → Irrigation → Pruning → Fertilization", 
  harvestprocessing: "Fruit plucking → Grading → Storage", yield: "80-100 quintals/acre",
  waterSchedule: [
    "Irrigation every 15-20 days in summer"
  ],
  seeds: "Saplings (60-80/acre)", temp: "10-20°C", duration: "5-7 years (first harvest)"
},

// 🌿 Spices & Cash
{ 
  name: "Cardamom", type: "Annual", category: "Cash", 
  image: "https://rukminim2.flixcart.com/image/480/640/kdkkdjk0/plant-sapling/f/t/s/dreamallelichi98-98-dream-mall-original-imafufeqj3jkr44h.jpeg?q=90", 
  sowingMonth: "June - July", harvestingMonth: "October - November", 
  growsteps: "Sapling planting → Irrigation → Shade maintenance", 
  harvestprocessing: "Pod plucking → Drying", yield: "2-3 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days in dry season"
  ],
  seeds: "Rhizomes/saplings", temp: "15-25°C", duration: "2-3 years (first harvest)"
},
{ 
  name: "Clove", type: "Annual", category: "Cash", 
  image: "https://c8.alamy.com/comp/FE00MR/background-of-drying-raw-red-and-green-clove-sticks-and-flowers-FE00MR.jpg", 
  sowingMonth: "June - July", harvestingMonth: "December - February", 
  growsteps: "Sapling planting → Irrigation → Pruning", 
  harvestprocessing: "Bud plucking → Drying", yield: "3-4 quintals/acre",
  waterSchedule: [
    "Irrigation every 12-15 days in dry season"
  ],
  seeds: "Saplings", temp: "20-30°C", duration: "6-8 years (first harvest)"
}
];

   



    const btnRabi = document.getElementById("btnRabi");
    const btnKharif = document.getElementById("btnKharif");
    const rabiSection = document.getElementById("rabiSection");
    const kharifSection = document.getElementById("kharifSection");
    const searchInput = document.getElementById("searchInput");
    const searchResults = document.getElementById("search-results");
    const cropsSection = document.getElementById("cropsSection");
    const infoPanel = document.getElementById("user-info-panel");
    const closeInfoBtn = document.getElementById("close-user-info");
    const infoImg = document.getElementById("user-info-img");
    const infoName = document.getElementById("user-info-name");
    const infoDetails = document.getElementById("user-info-details");

    const itemsPerPage = 6;
    let pageState = {}; // tracks current page for each section

    // Example crops dataset

    // Group crops into section IDs
    const cropGroups = {
      "rabi-food": [],
      "rabi-oilseed": [],
      "rabi-cash": [],
      "kharif-food": [],
      "kharif-oilseed": [],
      "kharif-cash": []
    };

    crops.forEach(crop => {
      if (crop.type === "Rabi" && crop.category === "Food") cropGroups["rabi-food"].push(crop);
      if (crop.type === "Rabi" && crop.category === "Oilseed") cropGroups["rabi-oilseed"].push(crop);
      if (crop.type === "Rabi" && crop.category === "Cash") cropGroups["rabi-cash"].push(crop);
      if (crop.type === "Kharif" && crop.category === "Food") cropGroups["kharif-food"].push(crop);
      if (crop.type === "Kharif" && crop.category === "Oilseed") cropGroups["kharif-oilseed"].push(crop);
      if (crop.type === "Kharif" && crop.category === "Cash") cropGroups["kharif-cash"].push(crop);
    });

    function renderSection(sectionId) {
      const container = document.getElementById(sectionId);
      container.innerHTML = "";
      const cropsArray = cropGroups[sectionId];
      if (!pageState[sectionId]) pageState[sectionId] = 0;
      const page = pageState[sectionId];
      const start = page * itemsPerPage;
      const end = start + itemsPerPage;
      const visibleCrops = cropsArray.slice(start, end);

      visibleCrops.forEach(crop => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <img src="${crop.image}" alt="${crop.name}">
          <h4>${crop.name}</h4>
          <button>More</button>
        `;
        card.querySelector("button").addEventListener("click", () => showDetails(crop));
        container.appendChild(card);
      });
    }

    function changePage(sectionId, direction) {
      const cropsArray = cropGroups[sectionId];
      const totalPages = Math.ceil(cropsArray.length / itemsPerPage);
      pageState[sectionId] = Math.max(0, Math.min(totalPages - 1, pageState[sectionId] + direction));
      renderSection(sectionId);
    }

    Object.keys(cropGroups).forEach(id => renderSection(id));

    btnRabi.addEventListener("click", () => {
      rabiSection.style.display = "block";
      kharifSection.style.display = "none";
      btnRabi.classList.add("active");
      btnKharif.classList.remove("active");
    });
    btnKharif.addEventListener("click", () => {
      kharifSection.style.display = "block";
      rabiSection.style.display = "none";
      btnKharif.classList.add("active");
      btnRabi.classList.remove("active");
    });

    function showDetails(crop) {
      infoPanel.style.display = "flex";
      infoImg.src = crop.image;
      infoName.textContent = crop.name;
      infoDetails.innerHTML = `
        <p><b>Growth Steps:</b> ${crop.growsteps}</p>
        <p><b>Seed Requirement:</b> ${crop.seeds}</p>
        <p><b>Duration:</b> ${crop.duration}</p>
        <p><b>Sowing Months:</b> ${crop.sowingMonth}</p>
        <p><b>Temperature Required:</b> ${crop.temp}</p>
        <p><b>Harvest Processing:</b> ${crop.harvestprocessing}</p>
        <p><b>Yield per Acre:</b> ${crop.yield}</p>
        <p><b>Water Requirement:</b><br> ${crop.waterSchedule.join(",<br> ")}</p>
      `;
    }
    closeInfoBtn.addEventListener("click", () => infoPanel.style.display = "none");

    searchInput.addEventListener("input", function () {
      const query = this.value.toLowerCase();
      if (query.length > 0) {
        cropsSection.style.display = "none";
        searchResults.style.display = "block";
        const results = crops.filter(crop => crop.name.toLowerCase().includes(query));
        searchResults.innerHTML = results.map(crop => `
          <div class="search-item" onclick="showDetailsFromSearch('${crop.name}')">
            <img src="${crop.image}" alt="${crop.name}">
            <span>${crop.name} (${crop.type})</span>
          </div>
        `).join("");
      } else {
        cropsSection.style.display = "block";
        searchResults.style.display = "none";
      }
    });

    window.showDetailsFromSearch = function(name) {
      const crop = crops.find(c => c.name === name);
      if (crop) showDetails(crop);
    };
