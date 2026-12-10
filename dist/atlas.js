(() => {
  function initMap() {
    const map = document.querySelector('.sg-map');
    if (!map) return;

    const views = [...map.querySelectorAll('[data-map-view]')];
    const viewButtons = [...map.querySelectorAll('[data-view-choice]')];
    const pins = [
      ...map.querySelectorAll('[data-map-view="quarter"] .sg-pin'),
      ...map.querySelectorAll('[data-map-view="overview"] .sg-pin'),
    ];
    const chooser = map.querySelector('#sg-stop');
    const cluster = map.querySelector('.sg-map-cluster');
    const link = map.querySelector('#sg-map-go');
    const time = map.querySelector('#sg-map-time');
    const place = map.querySelector('#sg-map-place');
    const desc = map.querySelector('#sg-map-desc');

    function setView(name) {
      views.forEach(view => { view.hidden = view.dataset.mapView !== name; });
      viewButtons.forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.viewChoice === name));
      });
    }

    function show(index, revealPin = true) {
      const pin = pins[index];
      if (!pin) return;
      if (revealPin) setView(pin.closest('[data-map-view]').dataset.mapView);
      if (revealPin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        pin.classList.remove('pin-pulse');
        void pin.offsetWidth;
        pin.classList.add('pin-pulse');
      }
      chooser.value = String(index);
      pins.forEach(item => {
        if (item === pin) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      });
      time.textContent = pin.dataset.time;
      place.textContent = pin.dataset.name;
      desc.textContent = pin.dataset.desc;
      link.setAttribute('href', pin.getAttribute('href'));
      link.textContent = 'Đọc chương ' + pin.dataset.time;
    }

    function modified(event) {
      return event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
    }

    pins.forEach((pin, index) => pin.addEventListener('click', event => {
      if (modified(event)) return;
      event.preventDefault();
      show(index);
    }));
    chooser.addEventListener('change', () => show(Number(chooser.value)));
    viewButtons.forEach(button => button.addEventListener('click', () => {
      setView(button.dataset.viewChoice);
    }));
    cluster.addEventListener('click', event => {
      if (modified(event)) return;
      event.preventDefault();
      setView('quarter');
      viewButtons.find(button => button.dataset.viewChoice === 'quarter').focus();
    });
    show(0, false);
    map.classList.add('sg-map-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMap, {once: true});
  else initMap();
})();
