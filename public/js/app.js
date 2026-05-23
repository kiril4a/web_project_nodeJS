const roleSelect = document.querySelector('#roleSelect');
const birthDateField = document.querySelector('#birthDateField');

if (roleSelect && birthDateField) {
  const syncBirthDate = () => {
    const input = birthDateField.querySelector('input');
    const isUser = roleSelect.value === 'user';

    birthDateField.style.display = isUser ? 'block' : 'none';
    input.required = isUser;
  };

  roleSelect.addEventListener('change', syncBirthDate);
  syncBirthDate();
}
