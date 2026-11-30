(function () {
  const form = document.getElementById('guest-form');
  const input = document.getElementById('dni');
  const result = document.getElementById('guest-result');
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const dni = HotelApp.digits(input.value);
    result.hidden = false;
    result.className = 'result-box';

    if (!HotelApp.validDni(dni)) {
      result.classList.add('error');
      result.textContent = 'Ingresá un DNI válido de 7 u 8 números.';
      input.focus();
      return;
    }

    button.disabled = true;
    result.textContent = 'Enviando solicitud…';
    try {
      await HotelApp.requestVisit(dni);
      result.textContent = 'Solicitud recibida. Acercate a recepción para confirmar tu visita.';
      input.value = '';
    } catch (error) {
      result.classList.add('error');
      result.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  input.addEventListener('input', () => {
    input.value = HotelApp.digits(input.value).slice(0, 8);
  });
})();
