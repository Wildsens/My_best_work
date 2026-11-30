# WILDSEN

Адаптивне портфоліо на React і Vite. Редизайн спирається на фрейм WILDSEN — Business Portfolio у Figma. Шрифт Inter зберігається локально разом із ліцензією.

## Локальний запуск

Потрібні Node.js 22 або новіший і npm. Розпакуйте ZIP, відкрийте термінал у папці проєкту й виконайте:

    npm ci
    npm run dev -- --host 127.0.0.1

Відкрийте адресу, яку Vite виведе в терміналі. За замовчуванням це http://127.0.0.1:5173/My_best_work/.

## Виробнича збірка

    npm run build
    npm run preview -- --host 127.0.0.1

Типова адреса прев’ю — http://127.0.0.1:4173/My_best_work/. Файли збірки з’являться у папці dist.

## Функції

- Info Doter доступний у Programs & Scripts та за шляхом /My_best_work/info. Трекер завантажує публічні звіти Valve з GitHub. Пошук працює серед уже завантажених звітів.
- Tail Bot відкривається за шляхом /My_best_work/tail-bot. Для роботи кабінету потрібні запуск із Telegram Mini App і налаштований VITE_TAIL_BOT_API_URL у файлі .env.local. Документація серверної частини є в projects/tail-bot/README.md.
- Telegram-канали доступні в розділі Posts. Кнопка Telegram у шапці відкриває Wildsen News.
- Convertor позначено як неактивний, як у вихідному проєкті. У розділі D&D описано, що Wildsen проводить ігри. Розділ Emoji готовий для майбутніх робіт.
