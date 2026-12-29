// Remember a tap on "Make a wish" that lands before app.js has loaded on a slow connection.
addEventListener('click', (e) => { if (e.target.closest?.('#start')) window.tappedEarly = true; });
