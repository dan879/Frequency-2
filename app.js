
const audio = document.getElementById('audio');
const picker = document.getElementById('filePicker');
const $ = id => document.getElementById(id);

let songs = [];
let current = -1;
let liked = new Set();
let tab = 'all';
let onlineTrack = false;
let searchTimer;

const fmt = seconds => {
  if (!isFinite(seconds)) return '0:00';
  return Math.floor(seconds / 60) + ':' +
    String(Math.floor(seconds % 60)).padStart(2, '0');
};

function choose() {
  picker.click();
}

$('addMusic').onclick = choose;
$('emptyAdd').onclick = choose;

picker.onchange = () => {
  [...picker.files].forEach(file => {
    if (!file.type.startsWith('audio/')) return;

    songs.push({
      file,
      url: URL.createObjectURL(file),
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Local audio'
    });
  });

  render();
  picker.value = '';
};

function render() {
  const visible = songs
    .map((song, index) => ({ ...song, index }))
    .filter(song => tab === 'all' || liked.has(song.index));

  $('songCount').textContent =
    songs.length + ' track' + (songs.length === 1 ? '' : 's');

  $('empty').style.display = visible.length ? 'none' : 'block';
  $('tracks').innerHTML = '';

  visible.forEach(song => {
    const element = document.createElement('div');
    element.className = 'track';

    element.innerHTML = `
      <div class="art">♫</div>
      <div class="track-info">
        <strong></strong>
        <span>Local audio</span>
      </div>
      <button aria-label="Like song">
        ${liked.has(song.index) ? '♥' : '♡'}
      </button>
    `;

    element.querySelector('strong').textContent = song.title;

    element.querySelector('.track-info').onclick = () => {
      load(song.index, true);
    };

    element.querySelector('button').onclick = () => {
      liked.has(song.index)
        ? liked.delete(song.index)
        : liked.add(song.index);

      render();
    };

    $('tracks').append(element);
  });
}

function load(index, autoplay) {
  if (!songs[index]) return;

  onlineTrack = false;
  current = index;
  audio.src = songs[index].url;

  $('nowTitle').textContent = songs[index].title;
  $('nowArtist').textContent = 'Local audio';
  $('likeCurrent').textContent =
    liked.has(index) ? '♥' : '♡';

  if (autoplay) audio.play();

  $('play').textContent = audio.paused ? '▶' : 'Ⅱ';
}

$('play').onclick = () => {
  if (audio.paused) {
    if (!audio.src && songs.length) {
      load(0, true);
    } else {
      audio.play();
    }
  } else {
    audio.pause();
  }
};

$('next').onclick = () => {
  if (songs.length) {
    load((current + 1) % songs.length, true);
  }
};

$('prev').onclick = () => {
  if (songs.length) {
    load((current - 1 + songs.length) % songs.length, true);
  }
};

$('likeCurrent').onclick = () => {
  if (current < 0) return;

  liked.has(current)
    ? liked.delete(current)
    : liked.add(current);

  $('likeCurrent').textContent =
    liked.has(current) ? '♥' : '♡';

  render();
};

audio.onplay = () => $('play').textContent = 'Ⅱ';
audio.onpause = () => $('play').textContent = '▶';

audio.onended = () => {
  if (onlineTrack) {
    onlineTrack = false;
    $('play').textContent = '▶';
  } else {
    $('next').click();
  }
};

audio.ontimeupdate = () => {
  if (audio.duration) {
    $('seek').value = audio.currentTime / audio.duration * 100;
    $('elapsed').textContent = fmt(audio.currentTime);
    $('duration').textContent = fmt(audio.duration);
  }
};

$('seek').oninput = event => {
  if (audio.duration) {
    audio.currentTime =
      audio.duration * event.target.value / 100;
  }
};

$('volume').oninput = event => {
  audio.volume = event.target.value;
};

audio.volume = 0.8;

document.querySelectorAll('.tab').forEach(button => {
  button.onclick = () => {
    tab = button.dataset.tab;

    document.querySelectorAll('.tab').forEach(item => {
      item.classList.toggle('active', item === button);
    });

    render();
  };
});

// Online music catalogue
async function searchMusic(query) {
  const results = $('searchResults');
  const status = $('searchStatus');

  if (!results || !status) return;

  if (!query.trim()) {
    results.innerHTML = '';
    status.textContent = '';
    return;
  }

  status.textContent = 'Searching...';
  results.innerHTML = '';

  try {
    const response = await fetch(
      'https://itunes.apple.com/search?term=' +
      encodeURIComponent(query) +
      '&entity=song&limit=20&country=gb'
    );

    const data = await response.json();

    results.innerHTML = '';

    if (!data.results.length) {
      status.textContent = 'No results found.';
      return;
    }

    status.textContent = data.results.length + ' results found';

    data.results.forEach(track => {
      const card = document.createElement('div');
      card.className = 'track catalogue-track';

      const artwork = document.createElement('img');
      artwork.className = 'art';
      artwork.src = track.artworkUrl100 || '';
      artwork.alt = '';

      const info = document.createElement('div');
      info.className = 'track-info';

      const title = document.createElement('strong');
      title.textContent = track.trackName;

      const artist = document.createElement('span');
      artist.textContent = track.artistName;

      info.append(title, artist);

      const preview = document.createElement('button');
      preview.textContent = track.previewUrl ? '▶ Preview' : 'Unavailable';

      preview.disabled = !track.previewUrl;

      preview.onclick = () => {
        onlineTrack = true;
        current = -1;
        audio.src = track.previewUrl;

        $('nowTitle').textContent = track.trackName;
        $('nowArtist').textContent = track.artistName;
        $('likeCurrent').textContent = '♡';

        audio.play();
      };

      const link = document.createElement('a');
      link.href = track.trackViewUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Apple Music';

      card.append(artwork, info, preview, link);
      results.append(card);
    });

  } catch (error) {
    status.textContent = 'Search failed. Please try again.';
  }
}

// Only activate catalogue search once its HTML exists
const catalogueSearch = $('catalogueSearch');

if (catalogueSearch) {
  catalogueSearch.addEventListener('input', event => {
    clearTimeout(searchTimer);

    const query = event.target.value;

    searchTimer = setTimeout(() => {
      searchMusic(query);
    }, 450);
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
