const express = require('express');
const axios = require('axios');
const userSessions = {};
const userLocations = {};
const app = express();
app.use(express.json());

// 🔑 LINE Channel Access Token（用環境變數）
const LINE_TOKEN = 'tptcYS17++IgKMuDoAf1Q1ePL8ajQqwkCuUUhoCqgVE0cxbUHAeLi5zVUlg5QHQug4IPs9YnXCJsxmzqS/DR8LldIi37ZBsL+EJlxoVmodoq9G8smqB3VXLaZ1dddHObd/Yj0c94jWIsTe3F6qE4GAdB04t89/1O/w1cDnyilFU=';



/* =========================
   📍 地點資料
   ========================= */
const PLACES = [
  // ===== 校內 =====
  {
    name: '國立高雄大學行政大樓',
    address: '高雄市楠梓區高雄大學路700號',
    latitude: 22.73450697035744,
    longitude:  120.28392955838655,
    tags: ['校內', '廁所', '飲水機','喝水']
  },
  {
    name: '國立高雄大學圖書資訊館',
    address: '高雄市楠梓區高雄大學路700號',
    latitude: 22.734519339413573,
    longitude: 120.28520092539136,
    tags: ['校內', '廁所', '飲水機', '讀書']
  },
  {
    name: '國立高雄大學體育館',
    address: '高雄市楠梓區高雄大學路700號',
    latitude: 22.734655399248105,
    longitude:  120.2781681737105,
    tags: ['校內', '廁所', '運動']
  },
  {
    name: '高雄大學二十街停車場',
    address: '高雄市楠梓區大學二十街32號32號對面',
    latitude: 22.729202567845217,
    longitude: 120.28308324471321,
    tags: ['停車', '停車格', '停車場','停車位']
  },
  // ===== 校外 / 周邊 =====
  {
    name: '藍田公園',
    address: '高雄市楠梓區藍田路',
    latitude: 22.728878784329886,
    longitude: 120.28542109528796,
    tags: ['公園', '廁所']
  },
  {
    name: '全家便利商店 高大藍田店',
    address: '高雄市楠梓區藍田路',
    latitude: 22.728844314573177,
    longitude: 120.28433731062819,
    tags: ['便利商店', '廁所', '飲水']
  },
  {
    name: '德民黃昏市場',
    address: '高雄市楠梓區德民路',
    latitude: 22.719917703643464,
    longitude: 120.28905468732886,
    tags: ['市場', '飲食']
  },
  {
    name: '右昌森林公園',
    address: '高雄市楠梓區右昌街',
    latitude: 22.719885738974085,
    longitude: 120.29373559528764,
    tags: ['公園', '廁所']
  },
  {
    name: '萊爾富便利商店 楠梓高大店',
    address: '高雄市楠梓區大學南路309號',
    latitude: 22.73236504167224,
    longitude: 120.2904117749826,
    tags: ['便利商店', '廁所', '飲水']
  },
  {
    name: '中油新厝德中站',
    address: '高雄市楠梓區德中路168號',
    latitude: 22.724581258576624,
    longitude: 120.27671368040988,
    tags: ['加油站', '廁所']
  },
  {
    name: '台灣中油 德民站',
    address: '811高雄市楠梓區德民路899號',
    latitude: 22.725214563395422,
    longitude: 120.27634888712224,
    tags: ['加油站', '廁所']
  },
  {
    name: '國立高雄大學管理學院一樓飲水機',
    address: '高雄市楠梓區高雄大學路700號\n開放時間：08:00-17:00',
    latitude: 22.7328121360152,
    longitude: 120.28780658113827,
    tags: ['校內', '飲水機', '喝水']
  },
  {
    name: '國立高雄大學管理學院一樓廁所',
    address: '高雄市楠梓區高雄大學路700號\n開放時間：08:00-17:00',
    latitude: 22.7328121360152,
    longitude: 120.28780658113827,
    tags: ['校內', '廁所']
  },
  {
    name: '大學十一街停車格',
    address: '高雄市楠梓區高雄大學路700號\n費率：每次30元',
    latitude: 22.731721829748675,
    longitude: 120.28744886781152,
    tags: ['停車', '停車格', '停車場','停車位']
  },
];

function findPlacesByTag(tag) {
  return PLACES.filter(p => p.tags.includes(tag));
}

function parseNavigationRequest(text) {
  const cmdMatch = text.match(/指令：(.+)/);
  const destMatch = text.match(/目的地：(.+)/);
  const latMatch = text.match(/([\d.]+)[、,\n]\s*([\d.]+)/);

  if (!cmdMatch || !destMatch || !latMatch) return null;

  return {
    command: cmdMatch[1].trim(),
    destination: destMatch[1].trim(),
    latitude: parseFloat(latMatch[2]),
    longitude: parseFloat(latMatch[1])
  };
}


/* =========================
   📐 距離計算
   ========================= */
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function placeFlexMessage(name) {
  const mapUrl =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(name);
    const ratingUrl = `https://boyuanisme.github.io/Project/rate.html`;

  return {
    type: 'flex',
    altText: `導航到 ${name}`,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        contents: [
          { type: 'text', text: '📍 導航地點', size: 'sm', color: '#1DB446' },
          {
            type: 'text',
            text: name,
            size: 'xl',
            weight: 'bold',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#1DB446',
            action: { type: 'uri', label: '🧭 開啟 Google Maps', uri: mapUrl }
          },
          {
            type: 'button',
            style: 'primary',  // secondary 也可以，但 primary 更保險
            action: { type: 'uri', label: '📝 評分此地點', uri: ratingUrl }
          }
        ]
      }
    }
  };
}


/* =========================
   🎨 Flex：地圖卡片
   ========================= */
function mapFlexMessage(place, distanceKm) {
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
  const ratingUrl = `https://boyuanisme.github.io/Project/rate.html`;

  return {
    type: 'flex',
    altText: `導航到 ${place.name}`,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        contents: [
          { type: 'text', text: '📍 最近地點', size: 'sm', color: '#1DB446' },
          { type: 'text', text: place.name, size: 'xl', weight: 'bold', wrap: true },
          { type: 'text', text: place.address, size: 'sm', color: '#666666', wrap: true },
          {
            type: 'text',
            text: `距離約 ${distanceKm.toFixed(2)} 公里`,
            size: 'sm',
            color: '#999999'
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#1DB446',
            action: { type: 'uri', label: '🧭 開啟 Google Maps', uri: mapUrl }
          },
          {
            type: 'button',
            style: 'primary',  // secondary 也可以，但 primary 更保險
            action: { type: 'uri', label: '📝 評分此地點', uri: ratingUrl }
          }
        ]
      }
    }
  };
}

/* =========================
   🌐 健康檢查
   ========================= */
app.get('/', (req, res) => {
  res.send('LINE Bot is running ✅');
});

async function replyLine(replyToken, messages) {
  try {
    await axios.post(
      'https://api.line.me/v2/bot/message/reply',
      { replyToken, messages },
      {
        headers: {
          Authorization: `Bearer ${LINE_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (e) {
    console.error('❌ Reply error:', e.response?.data || e.message);
  }
}


/* =========================
   🤖 Webhook
   ========================= */
app.post('/webhook', async (req, res) => {
  const event = req.body.events?.[0];
  if (!event) return res.sendStatus(200);

  let messages = [];

  /* =====================
     📍 使用者分享位置
     ===================== */
  if (event.type === 'message' && event.message.type === 'location') {
  const userId = event.source.userId;
  const { latitude, longitude } = event.message;

  const session = userSessions[userId];

  // 🔹 如果沒有 pendingQuery，只存位置就好
  if (!session || !session.pendingQuery) {
    userSessions[userId] = { latitude, longitude };

    messages.push({
      type: 'text',
      text: '✅ 已收到你的位置，請輸入「導航 + 地點」開始查詢'
    });

    await replyLine(event.replyToken, messages);
    return res.sendStatus(200);
  }

  // 🔹 有 pendingQuery → 直接算距離
  const query = session.pendingQuery;

  const candidates = PLACES.filter(p =>
    p.name.includes(query) || p.tags.includes(query)
  );

  if (candidates.length === 0) {
    messages.push(placeFlexMessage(query));
  } else {
    const nearest = candidates
      .map(p => ({
        place: p,
        distance: getDistance(latitude, longitude, p.latitude, p.longitude)
      }))
      .sort((a, b) => a.distance - b.distance)[0];

    messages.push(mapFlexMessage(nearest.place, nearest.distance));
  }

  // 🔹 清掉 session（避免下次污染）
  delete userSessions[userId];

  await replyLine(event.replyToken, messages);
  return res.sendStatus(200);
}



  /* =====================
     💬 文字訊息
     ===================== */
  if (event.type === 'message' && event.message.type === 'text') {
    const text = event.message.text.trim();

    // 🧭 捷徑導航請求
    const navReq = parseNavigationRequest(text);

    if (navReq && navReq.command === '導航請求') {
      const { destination, latitude, longitude } = navReq;

      const candidates = PLACES.filter(p =>
        p.tags.includes(destination)
      );

      if (candidates.length > 0) {
        let nearest = null;
        let min = Infinity;

        for (const p of candidates) {
          const d = getDistance(latitude, longitude, p.latitude, p.longitude);
          if (d < min) {
            min = d;
            nearest = p;
          }
        }

        messages.push(mapFlexMessage(nearest, min));
      } else {
        messages.push(placeFlexMessage(destination));
      }

      await replyLine(event.replyToken, messages);
      return res.sendStatus(200);
    }

    // 📥 捷徑只傳座標
    const coordMatch = text.match(/^(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (coordMatch) {
      const latitude = parseFloat(coordMatch[1]);
      const longitude = parseFloat(coordMatch[2]);

      let nearest = null;
      let min = Infinity;
      for (const p of PLACES) {
        const d = getDistance(latitude, longitude, p.latitude, p.longitude);
        if (d < min) {
          min = d;
          nearest = p;
        }
      }

      if (nearest) {
        messages.push(mapFlexMessage(nearest, min));
      }

      await replyLine(event.replyToken, messages);
      return res.sendStatus(200);
    }

    // 🧭 一般導航
    // 🧭 一般導航
    
    if (text.startsWith('導航 ')) {
      const query = text.replace('導航 ', '').trim();
      // 找符合名稱或標籤的地點
      const candidates = PLACES.filter(p =>
        p.name.includes(query) || p.tags.includes(query)
      );

      const userPos = userLocations[event.source.userId];
      if (candidates.length === 0) {
      // 地址不在 PLACES → 直接顯示 placeFlexMessage
    messages.push(placeFlexMessage(query));
  } else if (!userPos) {
    // 🔹 記住使用者這次要找什麼
    userSessions[event.source.userId] = {
      pendingQuery: query
    };

    messages.push({
      type: 'text',
      text: '📍 請分享你目前的位置，我會立刻幫你找最近的地點',
      quickReply: {
        items: [
          { type: 'action', action: { type: 'location', label: '分享目前位置' } }
        ]
      }
    });
  } else {
    // 使用已儲存的使用者座標計算距離
    const sorted = candidates
      .map(place => ({
        place,
        distance: getDistance(userPos.latitude, userPos.longitude, place.latitude, place.longitude)
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 1); 
    sorted.forEach(item => messages.push(mapFlexMessage(item.place, item.distance)));
    delete userLocations[event.source.userId];
  }
}




    // 📍 要求分享位置
   /* else if (text === '導航') {
      messages.push({
        type: 'text',
        text: '📍 請分享你目前的位置',
        quickReply: {
          items: [
            {
              type: 'action',
              action: { type: 'location', label: '分享目前位置' }
            }
          ]
        }
      });
    }*/

    // 🎤 語音捷徑
  else if (text === '設定語音') {
    messages.push({
      type: 'flex',
      altText: '語音捷徑設定',
      contents: {
        type: 'bubble',
        body: {
          type: 'box',
          layout: 'vertical',
          spacing: 'md',
          contents: [
            {
              type: 'text',
              text: '🎤 語音查詢',
              size: 'xl',
              weight: 'bold'
            },
            {
              type: 'text',
              text: '點擊下方按鈕即可匯入 Siri 捷徑，之後可用語音操作',
              size: 'sm',
              color: '#666666',
              wrap: true
            }
          ]
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: '#1DB446',
              action: {
                type: 'uri',
                label: '📥 匯入 Siri 捷徑',
                uri: 'https://www.icloud.com/shortcuts/9f9af0f355564074966333f35499d90e'
              }
            }
          ]
        }
      }
    });
  }
  else if (text === '使用說明') {
    messages.push({
        type: 'text',
        text:
          '🤖 感謝使用本服務\n' +
          '🎤 點「語音查詢」快速建置語音查詢\n' +
          '📍 新增地點、搜尋地點更方便\n' +
          '📝 導航後點擊「地點評分」留下回饋\n' +
          '❗ 遇到問題點「問題回報」即時反饋'
      });
  }

  else if (text === '文字查詢說明') {
    messages.push({
        type: 'text',
        text:
          '文字查詢格式\n' +
          '導航+空格+欲前往地點\n' +
          '即可進行查詢' 
      });
  }

    // ❓ 其他
    else {
      messages.push({
        type: 'text',
        text:
          '🤖 指令說明：\n' +
          '👉 導航 地點\n' +
          '👉 導航（分享位置）\n' +
          '👉 設定語音'
      });
    }

    await replyLine(event.replyToken, messages);
  }

  res.sendStatus(200);
});


/* =========================
   🚀 啟動
   ========================= */
app.listen(3000, () => {
  console.log('🚀 Server running at http://localhost:3000');
});
