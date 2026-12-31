// All words, Russian and English
let L = 0; export const lang = () => L ? 'en' : 'ru', setLang = l => { L = l === 'en' ? 1 : 0; };
export const pick = a => a[L];
const T = {
  title: ['Плюх', 'Ploop'], play: ['Играть', 'Play'], rain: ['Ливень', 'Downpour'], day: ['Задача дня', 'Puzzle of the day'], levels: ['Уровни', 'Levels'], skill: ['Умения', 'Skills'], breath: ['Выдох', 'Breathe'], settings: ['Настройки', 'Settings'],
  best: ['рекорд', 'best'], home: ['Домой', 'Home'], undo: ['Шаг назад', 'Step back'], again: ['Сначала', 'Start over'], hint: ['Подсказка', 'Hint'], cuts: ['разрезы', 'cuts'], back: ['Назад', 'Back'], next: ['Дальше', 'Next'], done: ['Готово', 'Done'], once: ['Ещё раз', 'Once more'],
  music: ['Музыка', 'Music'], fx: ['Звуки', 'Sounds'], buzz: ['Вибрация', 'Vibration'], lang: ['Язык', 'Language'], share: ['Поделиться игрой', 'Share the game'], wipe: ['Стереть прогресс', 'Erase progress'], sure: ['Точно стереть? Нажми ещё раз', 'Really erase? Tap once more'],
  stuck: ['Отсюда уже не выйдет. Шаг назад', 'No way out from here. Step back'], nocut: ['Разрезы кончились', 'No cuts left'], oil: ['Вода с маслом не смешивается', 'Oil and water do not mix'], locked: ['Сначала реши те, что раньше', 'Solve the earlier ones first'],
  over: ['Переполнилось', 'Overflow'], record: ['Новый рекорд!', 'A new best!'], tens: ['десяток', 'tens'], points: ['очков', 'points'], pair: ['на пару', 'per pair'],
  solved: ['Решено', 'Solved'], steps: ['ходов', 'moves'], copy: ['Скопировать результат', 'Copy the result'], copied: ['Скопировано', 'Copied'], tomorrow: ['Завтра будет новая.', 'A new one comes tomorrow.'],
  inn: ['Вдох', 'Breathe in'], out: ['Выдох', 'Breathe out'], breathDone: ['Минута тишины прошла', 'A quiet minute has passed'], breathText: ['Медленное дыхание, около шести раз в минуту, успокаивает. Вернись сюда, когда будет шумно.', 'Slow breathing, about six times a minute, calms you down. Come back when it gets loud.'],
  rest: ['Двадцать минут', 'Twenty minutes'], restText: ['Дай голове отдохнуть. То, чему ты научился, закрепляется как раз в перерыве.', 'Give your head a rest. What you have learned settles in during the break.'], more: ['Поиграю ещё', 'Keep playing'],
  skillText: ['Сколько секунд уходит на пару, которая даёт десять. Мерит «Ливень».', 'Seconds you need for a pair that makes ten. Measured in Downpour.'], skillNone: ['Сыграй в «Ливень», и здесь появятся твои секунды.', 'Play Downpour and your seconds will appear here.'], was: ['было', 'was'], auto: ['на автомате', 'by heart'], total: ['Десяток собрано', 'Tens made'],
  old: ['Этот браузер не умеет рисовать воду. Открой игру в свежем Chrome или Safari', 'This browser cannot draw the water. Open the game in a recent Chrome or Safari'],
  honest: ['Игра тренирует одно: быстрый счёт в уме. Для сдачи, скидок и времени его хватает. Умнее во всём сразу не делает ни одна игра.', 'This game trains one thing: quick sums in your head. Enough for change, discounts and time. No game makes you smarter at everything.'],
};
export const t = k => T[k][L];
export const WORLD = {
  ten: [['Десять', 'Ten'], ['Собери десять, и капля лопнет.', 'Make ten and the drop bursts.']],
  ice: [['Лёд', 'Ice'], ['Замёрзшую каплю не сдвинуть. Она тает от брызг.', 'A frozen drop will not move. Splashes melt it.']],
  oil: [['Масло и вода', 'Oil and water'], ['Синее с жёлтым не смешивается. Мыло дружит со всеми.', 'Blue and yellow never mix. Soap gets on with everyone.']],
  minus: [['Минус', 'Minus'], ['Полая капля не прибавляет, а отнимает.', 'A hollow drop takes away instead of adding.']],
  cent: [['Сотня', 'Hundred'], ['Капли выросли: теперь лопается сотня.', 'The drops have grown: now a hundred bursts.']],
  part: [['Доли', 'Parts'], ['Теперь полная капля это целая единица.', 'Now a full drop is one whole.']],
  all: [['Без подсказок', 'On your own'], ['Раньше пары носили один цвет. Больше не носят: ты и так их знаешь.', 'Pairs used to wear one colour. Not any more: you know them by now.']],
};
export const TIPS = { 'ten-1': ['Соедини их', 'Join them'], 'ten-3': ['Можно и втроём', 'Three can make it too'], 'ten-4': ['Нажми, и капля разделится пополам', 'Tap to split a drop in half'], 'ten-5': ['Разрез один. Где он нужнее?', 'One cut. Where is it needed most?'], 'ten-6': ['Иногда хватает и двойки', 'Sometimes a two is enough'], 'ten-8': ['Двадцать, это две десятки', 'Twenty is two tens'] };
export const RAIN = [['Собирай десятки, пока капли не дошли до черты', 'Make tens before the pile reaches the line'], ['Собери 20 и нажми: лопнут сразу две', 'Make 20 and tap: two burst at once'], ['А из 40 выходит целых четыре', 'And 40 gives you four of them']];
export const PRAISE = [['Плюх!', 'Ploop!'], ['Чисто!', 'Clean!'], ['Красиво!', 'Lovely!'], ['Сочно!', 'Juicy!'], ['Ловко!', 'Neat!']];
