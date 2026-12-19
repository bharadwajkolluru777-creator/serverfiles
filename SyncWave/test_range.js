const http = require('http');
http.get('http://localhost:8000/app_data/audio_uploads/dummy.mp3', {headers: {Range: 'bytes=0-'}}, (res) => {
    console.log(res.statusCode, res.headers);
});
