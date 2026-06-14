// используем window.supabaseClient (глобальную переменную)
const DAILY_LIMIT = 30;
const CLICKS_TO_SPROUT = 50;

let currentUser = null;
let state = {
    water: 0,
    sun: 0,
    love: 0,
    growth: 0,
    totalClicks: 0,
    lastVisitDate: '',
    dailyWater: 0,
    dailySun: 0,
    dailyLove: 0,
    todayDate: '',
    password: ''
};

window.addEventListener('load', () => {
    if (!window.supabaseClient) {
        alert('Supabase не загрузился');
        return;
    }

    document.getElementById('btnRegister').addEventListener('click', register);
    document.getElementById('btnLogin').addEventListener('click', login);
    document.getElementById('btnLogout').addEventListener('click', logout);
    document.getElementById('btnWater').addEventListener('click', () => doAction('water'));
    document.getElementById('btnSun').addEventListener('click', () => doAction('sun'));
    document.getElementById('btnLove').addEventListener('click', () => doAction('love'));

    const savedSession = sessionStorage.getItem('gardenSession');
    if (savedSession) {
        const { login, password } = JSON.parse(savedSession);
        attemptLogin(login, password);
    }
});

async function saveToCloud() {
    if (!currentUser) return;
    const client = window.supabaseClient;

    const { data: existing, error: selectError } = await client
        .from('users')
        .select('login')
        .eq('login', currentUser);

    // Если записей нет — создаём новую
    if (!existing || existing.length === 0) {
        const { error } = await client
            .from('users')
            .insert({
                login: currentUser,
                password: state.password,
                water: state.water,
                sun: state.sun,
                love: state.love,
                growth: state.growth,
                total_clicks: state.totalClicks,
                last_visit_date: state.lastVisitDate,
                daily_water: state.dailyWater,
                daily_sun: state.dailySun,
                daily_love: state.dailyLove,
                today_date: state.todayDate
            });
        if (error) console.error('❌ Ошибка создания:', error);
    } else {
        // Обновляем существующую
        const { error } = await client
            .from('users')
            .update({
                password: state.password,
                water: state.water,
                sun: state.sun,
                love: state.love,
                growth: state.growth,
                total_clicks: state.totalClicks,
                last_visit_date: state.lastVisitDate,
                daily_water: state.dailyWater,
                daily_sun: state.dailySun,
                daily_love: state.dailyLove,
                today_date: state.todayDate
            })
            .eq('login', currentUser);
        if (error) console.error('❌ Ошибка обновления:', error);
    }
}

async function loadFromCloud(login) {
    const client = window.supabaseClient;
    const { data, error } = await client
        .from('users')
        .select('*')
        .eq('login', login);

    if (error || !data || data.length === 0) return false;

    const userData = data[0];
    state.water = userData.water || 0;
    state.sun = userData.sun || 0;
    state.love = userData.love || 0;
    state.growth = userData.growth || 0;
    state.totalClicks = userData.total_clicks || 0;
    state.lastVisitDate = userData.last_visit_date || '';
    state.dailyWater = userData.daily_water || 0;
    state.dailySun = userData.daily_sun || 0;
    state.dailyLove = userData.daily_love || 0;
    state.todayDate = userData.today_date || '';
    state.password = userData.password || '';
    return true;
}

async function register() {
    const client = window.supabaseClient;
    const login = document.getElementById('loginInput').value.trim();
    const password = document.getElementById('passwordInput').value.trim();
    const errorEl = document.getElementById('loginError');

    if (!login || !password) {
        errorEl.textContent = 'Заполни оба поля';
        return;
    }

        const { data, error: checkError } = await client
        .from('users')
        .select('login')
        .eq('login', login);

    if (data && data.length > 0) {
        errorEl.textContent = 'Такой логин уже занят';
        return;
    }

    currentUser = login;
    state = {
        water: 0,
        sun: 0,
        love: 0,
        growth: 0,
        totalClicks: 0,
        lastVisitDate: getTodayString(),
        dailyWater: 0,
        dailySun: 0,
        dailyLove: 0,
        todayDate: getTodayString(),
        password: password
    };

    await saveToCloud();
    sessionStorage.setItem('gardenSession', JSON.stringify({ login, password }));
    enterGame();
}

async function login() {
    const login = document.getElementById('loginInput').value.trim();
    const password = document.getElementById('passwordInput').value.trim();
    await attemptLogin(login, password);
}

async function attemptLogin(login, password) {
    const errorEl = document.getElementById('loginError');

    if (!login || !password) {
        errorEl.textContent = 'Введи логин и пароль';
        return;
    }

    const exists = await loadFromCloud(login);
    if (!exists) {
        errorEl.textContent = 'Пользователь не найден';
        return;
    }

    if (state.password !== password) {
        errorEl.textContent = 'Неверный пароль';
        return;
    }

    currentUser = login;
    sessionStorage.setItem('gardenSession', JSON.stringify({ login, password }));
    processDaily();
    enterGame();
}

function logout() {
    currentUser = null;
    sessionStorage.removeItem('gardenSession');
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('loginInput').value = '';
    document.getElementById('passwordInput').value = '';
}

function enterGame() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'block';
    updateGrowth();
    render();
    showMessage('С возвращением! Цветок ждёт заботы.');
}

function getTodayString() {
    const d = new Date();
    return d.getFullYear() + '-' + 
           String(d.getMonth() + 1).padStart(2, '0') + '-' + 
           String(d.getDate()).padStart(2, '0');
}

function processDaily() {
    const today = getTodayString();

    if (state.todayDate !== today) {
        if (state.lastVisitDate && state.lastVisitDate !== today) {
            const lastDate = new Date(state.lastVisitDate);
            const currDate = new Date(today);
            const daysPassed = Math.floor((currDate - lastDate) / (1000 * 60 * 60 * 24));

            if (daysPassed > 0) {
                const decay = Math.min(daysPassed * 10, 100);
                state.water = Math.max(0, state.water - decay);
                state.sun = Math.max(0, state.sun - decay);
                state.love = Math.max(0, state.love - decay);
            }
        }

        state.dailyWater = 0;
        state.dailySun = 0;
        state.dailyLove = 0;
        state.todayDate = today;
        state.lastVisitDate = today;
    }

    updateGrowth();
    saveToCloud();
}

function doAction(type) {
    const limitField = 'daily' + type.charAt(0).toUpperCase() + type.slice(1);

    if (state[limitField] >= DAILY_LIMIT) {
        const names = { water: 'воды', sun: 'света', love: 'любви' };
        showMessage(`Сегодня я уже получил достаточно ${names[type]}. Приходи завтра!`);
        return;
    }

    state[type] = Math.min(100, state[type] + 1);
    state[limitField] += 1;
    state.totalClicks += 1;

    const messages = {
        water: ['Бульк! Вкусная водичка 💧', 'Спасибо, я хотел пить!', 'Освежает!'],
        sun: ['Как тепло и приятно ☀️', 'Солнышко греет листики!', 'Свет — это жизнь!'],
        love: ['Мур-мур... обожаю тебя 💖', 'Твои слова — лучшее удобрение!', 'Я таю от нежности...']
    };
    showMessage(messages[type][Math.floor(Math.random() * 3)]);

    if (state.totalClicks >= CLICKS_TO_SPROUT && state.growth === 0) {
        state.growth = 5;
        showMessage('🌱 Ура! Появился росток!');
    }

    updateGrowth();
    render();
    saveToCloud();
    spawnParticles(type);
}

function updateGrowth() {
    state.growth = Math.round((state.water + state.sun + state.love) / 3);
    if (state.totalClicks < CLICKS_TO_SPROUT) {
        state.growth = 0;
    }
}

function render() {
    const g = state.growth;

    document.querySelector('.stem').style.height = (g * 2) + 'px';

    const leafOpacity = g >= 15 ? 1 : 0;
    document.querySelectorAll('.leaf').forEach(leaf => {
        leaf.style.opacity = leafOpacity;
        const leafScale = 0.8 + (g / 100) * 0.8;
        leaf.style.width = (18 * leafScale) + 'px';
        leaf.style.height = (10 * leafScale) + 'px';
    });

    const flower = document.querySelector('.flower-head');
    if (g < 30) {
        flower.style.transform = 'translateX(-50%) scale(0)';
        flower.style.opacity = '0';
    } else {
        const scale = ((g - 30) / 70) * 1.5;
        flower.style.transform = `translateX(-50%) scale(${scale})`;
        flower.style.opacity = '1';
    }

    let stageName = '';
    if (g === 0) stageName = '🌰 Семечко (нужно 50 кликов)';
    else if (g < 25) stageName = '🌱 Росточек';
    else if (g < 45) stageName = '🌿 Кустик';
    else if (g < 65) stageName = '🌷 Бутон';
    else if (g < 85) stageName = '🌸 Цветочек';
    else stageName = '🌻 Огромный цветок';
    document.getElementById('plantName').textContent = stageName;

    document.getElementById('waterFill').style.width = state.water + '%';
    document.getElementById('sunFill').style.width = state.sun + '%';
    document.getElementById('loveFill').style.width = state.love + '%';
    document.getElementById('waterLimit').textContent = `${state.dailyWater}/${DAILY_LIMIT}`;
    document.getElementById('sunLimit').textContent = `${state.dailySun}/${DAILY_LIMIT}`;
    document.getElementById('loveLimit').textContent = `${state.dailyLove}/${DAILY_LIMIT}`;

    const plant = document.getElementById('plant');
    if (g > 70) {
        plant.classList.add('plant-happy');
        plant.classList.remove('plant-sad');
        setTimeout(() => plant.classList.remove('plant-happy'), 500);
    } else if (g < 20) {
        plant.classList.add('plant-sad');
    } else {
        plant.classList.remove('plant-sad');
    }
}

function showMessage(text) {
    const msgEl = document.getElementById('message');
    msgEl.textContent = text;
    msgEl.style.opacity = '1';
    msgEl.style.transform = 'translateY(0)';
    clearTimeout(window.msgTimeout);
    window.msgTimeout = setTimeout(() => {
        msgEl.style.opacity = '0';
        msgEl.style.transform = 'translateY(-10px)';
    }, 2500);
}

function spawnParticles(type) {
    const emojis = {
        water: ['💧', '💦'],
        sun: ['✨', '☀️', '🌟'],
        love: ['💕', '💖', '💗', '🩷']
    };
    const list = emojis[type];
    for (let i = 0; i < 6; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        p.textContent = list[Math.floor(Math.random() * list.length)];
        p.style.left = '50%';
        p.style.top = '55%';
        p.style.setProperty('--dx', (Math.random() - 0.5) * 150 + 'px');
        p.style.setProperty('--dy', -(Math.random() * 120 + 30) + 'px');
        p.style.fontSize = (Math.random() * 15 + 10) + 'px';
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 1000);
    }
}