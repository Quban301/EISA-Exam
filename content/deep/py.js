'use strict';
// Python (PM-11) and web scraping with Python (PM-03 PS11). Python is read, traced, completed and written here;
// it is not executed in the browser, so lessons tell the learner to run snippets in a real interpreter too.
const { R, C, TF, FILL, WR, G, LAB, Q, T, S, tip, exam, warn, ul, ol, table, code, kt } = require('../helpers');

const TY = 'py.types', FL = 'py.flow', ST = 'py.struct', FI = 'py.files', SC = 'py.scrape';

const trace = (title, brief, codeText, cols, rows, given) => LAB('trace', { title, brief, code: codeText, cols, rows, given });

module.exports = {
  kts: [
    kt(TY, 'Python data types, variables and operators', 20),
    kt(FL, 'Branching and iteration', 20),
    kt(ST, 'Functions, collections, documentation and structure', 20),
    kt(FI, 'Files, console input/output, errors, testing and built-in modules', 25),
    kt(SC, 'Web scraping, APIs, regex, pandas and data mining', 15),
  ],
  lessons: [
    { id: 'py-types', title: 'Python 1: types, variables & operators', kts: [TY], covers: ['PM11.PS01'], minutes: 35, steps: [
      R(`<h3>Run it yourself</h3><p>Install Python from python.org (or use any online Python editor) and type each example. The platform checks your understanding; a real interpreter builds muscle memory.</p>${code('name = "Zola"          # str\nage = 22               # int\nheight = 1.68          # float\nactive = True          # bool   (capital T)\nnothing = None\nprint(type(age))       # <class \'int\'>')}<p>Python is <b>dynamically typed</b> (a name can later refer to another type) but <b>strongly typed</b> (<code>"5" + 1</code> is an error).</p>`),
      C('What does <code>"5" + 1</code> do in Python?', ['"51"', '6', 'raises TypeError', 'None'], 2, 'Strong typing: convert with int("5") or str(1).', TY),
      R(`<h3>Operators</h3>${table(['Operator', 'Meaning', 'Example → result'], [['+ - *', 'usual', '7 * 2 → 14'], ['/', 'true division', '7 / 2 → 3.5'], ['//', 'floor division', '7 // 2 → 3, −7 // 2 → −4'], ['%', 'remainder', '7 % 2 → 1'], ['**', 'power', '2 ** 5 → 32'], ['== != &lt; &gt; &lt;= &gt;=', 'comparison', '3 != 4 → True'], ['and or not', 'logical', 'True and not False → True'], ['in', 'membership', '"a" in "cat" → True'], ['is', 'same object', 'x is None'], ['+= -=', 'compound assignment', 'n += 1 (there is no ++)']])}<p>Precedence: <code>**</code>, then unary −, then <code>* / // %</code>, then <code>+ -</code>, then comparisons, <code>not</code>, <code>and</code>, <code>or</code>.</p>`),
      FILL('What is <code>17 // 5</code>?', ['3'], '3', 'Floor division.', TY),
      FILL('What is <code>2 + 3 * 2 ** 2</code>?', ['14'], '14', '2**2=4, 3*4=12, +2.', TY),
      R(`<h3>Conversion and strings</h3>${code('int("42")      float("3.5")     str(99)      bool("")  # False\nint(3.9)       # 3   truncates\nround(3.567, 2)  # 3.57\n\ns = "Developer"\ns[0]      # "D"          s[-1]     # "r"\ns[0:3]    # "Dev"        s[::-1]   # reversed\nlen(s)    # 9            s.upper(), s.lower(), s.strip(), s.split(","), s.replace("e","3")\nf"{name} is {age} years old"      # f-string')}<p>Strings are <b>immutable</b>: methods return new strings.</p>`),
      C('<code>"Python"[1:4]</code> gives…', ['"Pyt"', '"yth"', '"ytho"', '"tho"'], 1, 'Start included, end excluded.', TY),
      G.sort('What type?', ['int', 'float', 'str', 'bool'], [['42', 0], ['3.0', 1], ['"7"', 2], ['False', 3], ['7 // 2', 0], ['7 / 7', 1], ['"True"', 2], ['3 > 2', 3]]),
      trace('Trace the variables', '<p>Fill in the final values after all the lines have run.</p>', `a = 7
b = 2
c = a // b
d = a % b
a += c * d`, ['when', 'a', 'b', 'c', 'd'], [[null, '10', '2', '3', '1']], [['end']]),
      WR('Explain the difference between <code>/</code>, <code>//</code> and <code>%</code> with examples.', 3, [['float|true division|decimal|3\\.5'], ['floor|integer|whole|round(s|ed)? down'], ['remainder|modul']], ['/ true division', '// floor division', '% remainder'], '/ is true division giving a float (7/2 = 3.5), // is floor division giving the whole number 3, and % gives the remainder 1.', TY),
    ] },

    { id: 'py-flow', title: 'Python 2: decisions & loops', kts: [FL], covers: ['PM11.PS02'], minutes: 35, steps: [
      R(`<h3>Indentation is the syntax</h3>${code('mark = 68\nif mark >= 75:\n    result = "distinction"\nelif mark >= 50:\n    result = "pass"\nelse:\n    result = "fail"\n\nlabel = "adult" if age >= 18 else "minor"      # conditional expression\n\nmatch command:            # Python 3.10+\n    case "start": run()\n    case "stop":  halt()\n    case _:       print("unknown")')}<p><b>Truthy/falsy:</b> <code>0, "", [], {}, None, False</code> are false.</p>`),
      C('With <code>mark = 75</code>, the code above gives…', ['pass', 'distinction', 'fail', 'nothing'], 1, '>= includes 75.', FL),
      R(`<h3>Loops</h3>${code('for i in range(5):          # 0 1 2 3 4\n    print(i)\nfor i in range(2, 10, 3):   # 2 5 8\n    print(i)\nfor index, name in enumerate(["a", "b"]):\n    print(index, name)\n\nn = 3\nwhile n > 0:\n    print(n)\n    n -= 1\n\nfor x in data:\n    if x < 0:  continue      # skip to next\n    if x == 99: break        # leave the loop\nelse:\n    print("finished without break")')}`),
      FILL('How many times does <code>for i in range(3, 12, 4)</code> run?', ['3', 'three'], '3', 'i = 3, 7, 11.', FL),
      C('Which loop is best when you do not know the number of repetitions in advance?', ['for with range', 'while', 'if', 'match'], 1, 'Repeat while a condition holds.', FL),
      trace('Trace a loop', '<p>Fill in <code>total</code> after each pass.</p>', `total = 0
for i in range(1, 6):
    if i % 2 == 0:
        continue
    total += i * i`, ['i', 'total'], [[null, '1'], [null, '1'], [null, '10'], [null, '10'], [null, '35']], [['1'], ['2'], ['3'], ['4'], ['5']]),
      LAB('debug', { title: 'Find the Python errors', brief: '<p>This should print the average of the positive numbers. Find the <b>3 errors</b>.</p>', lines: ['nums = [4, -2, 6]', 'total = 0', 'count = 0', 'for n in nums', '    if n > 0:', '        total += n', '        count =+ 1', 'print(total / Count)'], errors: [{ line: 4, type: 'Syntax error', fix: ['colon|:'], explain: 'A for line ends with a colon.' }, { line: 7, type: 'Logic error', fix: ['\\+=|plus.?equals|increment|count \\+ 1'], explain: '=+ 1 assigns +1 every time; use += 1.' }, { line: 8, type: 'Runtime error', fix: ['count|capital|case|lower|name'], explain: 'Count is not defined: names are case sensitive.' }] }),
      G.order('Number guessing game', ['Choose a secret number', 'Start a while loop', 'Read the guess and convert it to int', 'Compare and say higher or lower', 'break when correct']),
    ] },

    { id: 'py-structures', title: 'Python 3: functions, collections & tidy code', kts: [ST], covers: ['PM11.PS01', 'PM11.PS04'], minutes: 45, steps: [
      R(`<h3>Four collections</h3>${table(['Type', 'Written', 'Ordered?', 'Changeable?', 'Duplicates?'], [['list', '[1, 2, 2]', 'yes', 'yes', 'yes'], ['tuple', '(1, 2)', 'yes', 'no', 'yes'], ['set', '{1, 2}', 'no', 'yes', 'no'], ['dict', '{"a": 1}', 'insertion order', 'yes', 'keys unique']])}${code('marks = [55, 70]\nmarks.append(90); marks.insert(0, 40); marks.remove(70); last = marks.pop()\nsorted(marks), marks.sort(reverse=True), sum(marks), max(marks)\n\nages = {"Ann": 21}\nages["Ben"] = 25\nages.get("Cat", 0)            # no KeyError\nfor name, age in ages.items(): print(name, age)\n\nsquares = [x*x for x in range(6) if x % 2 == 0]     # [0, 4, 16]')}`),
      C('Which collection cannot be changed after creation?', ['list', 'tuple', 'set', 'dict'], 1, 'Tuples are immutable.', ST),
      FILL('What does <code>len(set([1,2,2,3,3,3]))</code> give?', ['3'], '3', 'Sets remove duplicates.', ST),
      R(`<h3>Functions, scope and documentation</h3>${code('def average(marks, round_to=1):\n    """Return the average of a list of marks.\n\n    marks    : list of numbers (not empty)\n    round_to : decimal places\n    """\n    if not marks:\n        raise ValueError("no marks")\n    return round(sum(marks) / len(marks), round_to)\n\naverage([50, 61])                 # 55.5\naverage(marks=[1, 2], round_to=0)  # keyword arguments\ndef total(*args, **kwargs): ...    # variable arguments\n\ncount = 0\ndef bump():\n    global count                   # needed to REASSIGN a global\n    count += 1')}<p><b>Style (PEP 8):</b> 4-space indents, <code>snake_case</code> names, <code>PascalCase</code> classes, comments explain <i>why</i>, docstrings explain <i>what</i> and are shown by <code>help()</code>.</p>`),
      C('What is the triple-quoted text directly under <code>def</code> called?', ['a comment', 'a docstring', 'a decorator', 'a string error'], 1, 'Docstring.', ST),
      R(`<h3>Classes in Python</h3>${code('class Account:\n    def __init__(self, owner, balance=0):\n        self.owner = owner\n        self._balance = balance        # "private" by convention\n    def deposit(self, amount):\n        if amount > 0:\n            self._balance += amount\n    def __str__(self):\n        return f"{self.owner}: R{self._balance}"\n\nclass Savings(Account):\n    def add_interest(self, rate):\n        self.deposit(self._balance * rate)')}`),
      trace('Trace a function', '<p>What does each call print?</p>', `def mystery(items, n=2):
    return [x for x in items if x % n == 0]

print(len(mystery([1,2,3,4,5,6])))
print(sum(mystery([1,2,3,4,5,6], 3)))
print(mystery([10, 15, 20], 10)[-1])`, ['line', 'output'], [[null, '3'], [null, '9'], [null, '20']], [['first print'], ['second print'], ['third print']]),
      G.match('Collection methods', [['Add to end of list', 'append()'], ['Remove and return last item', 'pop()'], ['Safe dictionary read', 'get()'], ['Key and value pairs', 'items()'], ['Break text into a list', 'split()'], ['Glue a list into text', 'join()']]),
      WR('Write a Python function <code>count_words(text)</code> that returns a dictionary of how often each word appears.', 4, [['def\\s+count_words'], ['split'], ['for'], ['return']], ['Defines the function', 'Splits the text', 'Loops over words', 'Returns the dictionary'], 'def count_words(text):\n    counts = {}\n    for w in text.lower().split():\n        counts[w] = counts.get(w, 0) + 1\n    return counts', ST),
    ] },

    { id: 'py-files-errors', title: 'Python 4: input/output, files, errors & modules', kts: [FI], covers: ['PM11.PS03', 'PM11.PS05', 'PM11.PS06'], minutes: 45, steps: [
      R(`<h3>Console</h3>${code('name = input("Name: ")           # ALWAYS returns a string\nage = int(input("Age: "))\nprint("Hi", name, sep=" ", end="!\\n")\nprint(f"{price:.2f}")            # 2 decimals')}`),
      C('The user types 5. What is <code>input() * 3</code>?', ['15', '"555"', 'an error', '8'], 1, 'input returns a string; strings repeat.', FI),
      R(`<h3>Files</h3>${code('with open("marks.txt", "w") as f:      # "w" overwrites, "a" appends, "r" reads\n    f.write("Ann,70\\n")\n\nwith open("marks.txt") as f:           # closes automatically, even on error\n    for line in f:\n        name, mark = line.strip().split(",")\n\nimport csv, json\nwith open("m.csv", newline="") as f:\n    rows = list(csv.DictReader(f))\ndata = json.load(open("c.json"))       # json.dump(data, f) writes')}`),
      C('Which mode adds to the end of a file without erasing it?', ['"r"', '"w"', '"a"', '"x"'], 2, 'Append.', FI),
      R(`<h3>Exceptions</h3>${code('try:\n    value = int(text)\n    result = 100 / value\nexcept ValueError:\n    print("Not a number")\nexcept ZeroDivisionError as e:\n    print("Cannot divide:", e)\nelse:\n    print(result)              # only if no exception\nfinally:\n    print("always runs")\n\nraise ValueError("amount must be positive")')}${table(['Exception', 'Cause'], [['SyntaxError / IndentationError', 'bad grammar: the program will not start'], ['NameError', 'unknown name'], ['TypeError', 'wrong type'], ['ValueError', 'right type, bad value'], ['IndexError / KeyError', 'missing position / key'], ['FileNotFoundError', 'no such file']])}`),
      G.match('Which exception?', [['int("abc")', 'ValueError'], ['[1,2][5]', 'IndexError'], ['{"a":1}["b"]', 'KeyError'], ['1/0', 'ZeroDivisionError'], ['"a" + 2', 'TypeError'], ['print(totl)', 'NameError']]),
      R(`<h3>Testing</h3>${code('import unittest\n\nclass TestAverage(unittest.TestCase):\n    def test_two_values(self):\n        self.assertEqual(average([50, 60]), 55)\n    def test_empty_raises(self):\n        with self.assertRaises(ValueError):\n            average([])\n\nunittest.main()\nassert total >= 0, "total went negative"')}<h3>Built-in modules</h3>${code('import math, random, os, sys, datetime\nmath.sqrt(16); math.ceil(4.1); math.floor(4.9); math.pi\nrandom.randint(1, 6); random.choice(names); random.shuffle(names)\nos.getcwd(); os.listdir("."); os.path.exists(p); os.path.join("a", "b"); os.makedirs("out", exist_ok=True)\nsys.argv; sys.exit(0)\ntoday = datetime.date.today()\ndue = today + datetime.timedelta(days=14)\ndue.strftime("%d %B %Y"); datetime.datetime.strptime("2026-12-07", "%Y-%m-%d")')}`),
      C('Which module would you use to check whether a file exists?', ['math', 'random', 'os', 'sys.argv'], 2, 'os.path.exists.', FI),
      LAB('debug', { title: 'Fix the file reader', brief: '<p>This should total the numbers in a file, one per line, skipping bad lines. Find the <b>3 errors</b>.</p>', lines: ['total = 0', 'with open("nums.txt", "w") as f:', '    for line in f:', '        try:', '            total += line.strip()', '        except KeyError:', '            continue', 'print(total)'], errors: [{ line: 2, type: 'Logic error', fix: ['"r"|\\br\\b|read'], explain: '"w" opens for writing and erases the file.' }, { line: 5, type: 'Runtime error', fix: ['int|float|convert|cast'], explain: 'Convert the text to a number.' }, { line: 6, type: 'Logic error', fix: ['value ?error'], explain: 'A bad number raises ValueError.' }] }),
      WR('Describe how try / except / else / finally work.', 4, [['try[^.]*(risk|might|may|could|code)'], ['except[^.]*(handle|catch|error|exception)'], ['else[^.]*(no (error|exception)|success)'], ['finally[^.]*always']], ['try holds risky code', 'except handles errors', 'else runs when no error', 'finally always runs'], 'try holds code that might fail. except handles the error. else runs when there is no exception. finally always runs.', FI),
    ] },

    { id: 'py-scraping', title: 'Python 5: web scraping, regex & data analysis', kts: [SC], covers: ['PM03.PS11'], minutes: 45, steps: [
      R(`<h3>Procedure (and the law)</h3>${ol(['Check for an official <b>API</b> first.', 'Read the site\'s <b>terms</b> and <code>robots.txt</code>; respect rate limits.', 'Do not collect personal information without a lawful reason (<b>POPIA</b>); respect copyright.', 'Inspect the page with <b>developer tools</b>; find selectors. Check sitemaps.', 'Fetch, parse, extract, clean, store, monitor.'])}`),
      R(`<h3>requests + Beautiful Soup</h3>${code('import requests\nfrom bs4 import BeautifulSoup\n\nr = requests.get("https://example.com/books", params={"page": 1}, timeout=10,\n                 headers={"User-Agent": "study-bot"})\nr.raise_for_status()                       # error on 4xx/5xx\nsoup = BeautifulSoup(r.text, "html.parser")\n\nfor card in soup.select("div.book"):       # CSS selectors\n    title = card.select_one("h2").get_text(strip=True)\n    link = card.find("a")["href"]\n\nrequests.post(url, data={"q": "python"})   # HTTP POST (forms)')}${table(['Selector', 'Matches'], [['h2', 'element'], ['#main', 'id'], ['.price', 'class'], ['a[href^="https"]', 'attribute starts with'], ['li:nth-child(2)', 'pseudo-class']])}`),
      C('Which selector matches elements with class "price"?', ['#price', '.price', 'price', '[price]'], 1, 'Dot = class.', SC),
      R(`<h3>Other tools</h3>${table(['Tool', 'Best for'], [['<b>lxml.html</b>', 'fast parsing and XPath; also reads XML; can inspect form fields'], ['<b>pyquery</b>', 'jQuery-like selecting'], ['<b>Scrapy</b>', 'crawling many pages: spiders, pipelines, throttling; can be deployed on a server on a schedule'], ['<b>Selenium</b>', 'drives a real browser: pages built by JavaScript, clicks, logins'], ['<b>Web APIs</b>', 'structured JSON/XML, usually with a key'], ['HTTPS / sessions', 'keep <code>verify=True</code>; use <code>requests.Session()</code> for cookies']])}${code('class BooksSpider(scrapy.Spider):\n    name = "books"\n    start_urls = ["https://example.com/books"]\n    def parse(self, response):\n        for b in response.css("div.book"):\n            yield {"title": b.css("h2::text").get()}\n        next_page = response.css("a.next::attr(href)").get()\n        if next_page:\n            yield response.follow(next_page, self.parse)')}`),
      C('The prices only appear after JavaScript runs. Which tool?', ['requests alone', 'Selenium', 'csv module', 'math'], 1, 'A real browser is needed (or call the underlying API).', SC),
      R(`<h3>Regular expressions</h3>${code('import re\nre.findall(r"\\d+", "Room 12, floor 3")          # ["12", "3"]\nre.search(r"R\\s?(\\d+(\\.\\d{2})?)", "Price: R 249.99").group(1)   # "249.99"\nre.sub(r"\\s+", " ", messy).strip()\n# \\d digit  \\w word char  \\s space  . any\n# * 0+   + 1+   ? 0/1   {3} exactly 3   ^ start   $ end   [A-Z] set   ( ) group')}`),
      FILL('Which regex token matches one digit? (backslash + letter)', ['\\\\d', '\\[0-9\\]'], '\\d', '\\d = digit.', SC),
      LAB('js', { title: 'Practise the same patterns', brief: '<p>Regex works the same way in JavaScript. Write <code>prices(text)</code> returning every price written like <code>R12.50</code> as <b>numbers</b>.</p>', starter: 'function prices(text) {\n\n}\n', solution: 'function prices(text) {\n  return (text.match(/R\\d+\\.\\d{2}/g) || []).map(s => Number(s.slice(1)));\n}\n', tests: [{ name: 'finds two prices', js: 'JSON.stringify(prices("A R12.50 and B R3.00")) === "[12.5,3]"' }, { name: 'none', js: 'prices("no prices 12").length === 0' }] }),
      R(`<h3>Store, analyse, visualise, mine</h3>${code('import pandas as pd\nimport matplotlib.pyplot as plt\n\ndf = pd.DataFrame(rows)\ndf.to_csv("books.csv", index=False)\ndf = pd.read_csv("books.csv")\ndf.head(); df.info(); df.describe()\ndf = df.drop_duplicates().dropna(subset=["price"])\ndf[df["price"] > 100].sort_values("price")\ndf.groupby("category")["price"].mean().plot(kind="bar")\nplt.title("Average price"); plt.show()')}${table(['Data mining task', 'Kind', 'Example'], [['Classification', 'predictive, supervised', 'spam or not'], ['Regression', 'predictive, supervised', 'predict a price'], ['Clustering', 'descriptive, unsupervised', 'group similar customers'], ['Association', 'descriptive, unsupervised', 'bread is bought with butter'], ['Reinforcement learning', 'learns by reward', 'game agent']])}`),
      G.sort('Predictive or descriptive?', ['Predictive', 'Descriptive'], [['Classify emails as spam', 0], ['Forecast next month sales', 0], ['Group shoppers into segments', 1], ['Find items bought together', 1], ['Estimate a house price', 0], ['Summarise visit patterns', 1]]),
    ] },
  ],

  bank: [
    Q(TY, 'What is the type of 10 / 2?', ['int', 'float', 'str', 'bool'], 1, 'True division gives float.'),
    Q(TY, '10 % 3 equals…', ['3', '1', '0', '3.33'], 1, 'Remainder.'),
    Q(TY, 'Which is the correct boolean value in Python?', ['true', 'True', 'TRUE', '"true"'], 1, 'Capital T.'),
    Q(TY, '"abc"[::-1] gives…', ['"abc"', '"cba"', '"c"', 'error'], 1, 'Reversed.'),
    Q(TY, '2 ** 3 ** 1 equals…', ['6', '8', '9', '1'], 1, '2**3.'),
    T(TY, 'Python strings are immutable.', true),
    T(TY, 'n++ increments a variable in Python.', false),
    S(TY, 'What is the difference between == and = in Python?', 2, [['==[^.]*(compar|equal|check)'], ['(?<!=)=(?!=)[^.]*(assign)|assign']], ['== compares', '= assigns'], '== compares two values for equality. = assigns a value to a variable.'),

    Q(FL, 'range(4) produces…', ['1 to 4', '0 to 3', '0 to 4', '4 only'], 1, '0,1,2,3.'),
    Q(FL, 'Which leaves a loop immediately?', ['continue', 'break', 'pass', 'return only'], 1, 'break.'),
    Q(FL, 'Which is falsy?', ['[0]', '"0"', '[]', '-1'], 2, 'Empty list.'),
    Q(FL, 'Python marks a code block using…', ['braces', 'indentation', 'END', 'brackets'], 1, 'Indentation.'),
    Q(FL, '"else if" is written…', ['elseif', 'elif', 'else if', 'elsif'], 1, 'elif.'),
    T(FL, 'pass is a statement that does nothing.', true),
    S(FL, 'When would you use a for loop and when a while loop?', 2, [['for[^.]*(known|each|sequence|number of|collection|range)'], ['while[^.]*(condition|unknown|until|as long)']], ['for: known sequence', 'while: condition based'], 'Use for to go through a known sequence or range. Use while when you repeat as long as a condition is true.'),

    Q(ST, 'Which creates a dictionary?', ['[1, 2]', '(1, 2)', '{"a": 1}', '{1, 2}'], 2, 'key: value.'),
    Q(ST, 'Which keyword defines a function?', ['function', 'def', 'func', 'lambda only'], 1, 'def.'),
    Q(ST, '[x*2 for x in range(3)] is…', ['[0, 2, 4]', '[2, 4, 6]', '[0, 1, 2]', 'error'], 0, 'List comprehension.'),
    Q(ST, 'Which method name is the constructor?', ['__start__', '__init__', 'constructor', 'new_self'], 1, '__init__.'),
    Q(ST, 'ages.get("x", 0) when "x" is missing returns…', ['KeyError', '0', 'None', '"x"'], 1, 'Default.'),
    T(ST, 'A function with no return statement returns None.', true),
    S(ST, 'Why are docstrings and comments useful?', 2, [['understand|read|explain|document'], ['maintain|other developers|later|team|help']], ['Explain the code', 'Help maintenance'], 'They explain what and why so others can understand and maintain the code.'),

    Q(FI, 'input() always returns a…', ['number', 'string', 'list', 'boolean'], 1, 'String.'),
    Q(FI, '"with open(...)" ensures the file is…', ['encrypted', 'closed automatically', 'copied', 'sorted'], 1, 'Context manager.'),
    Q(FI, 'Which block always runs?', ['else', 'except', 'finally', 'try only on success'], 2, 'finally.'),
    Q(FI, 'random.randint(1, 6) can return 6.', ['True, both ends are included', 'False, 6 is excluded', 'Only sometimes with a seed', 'It returns a float'], 0, 'Inclusive.'),
    Q(FI, 'Which module handles dates?', ['datetime', 'os', 'math', 're'], 0, 'datetime.'),
    Q(FI, 'int("3.5") raises…', ['TypeError', 'ValueError', 'KeyError', 'nothing'], 1, 'Invalid literal.'),
    T(FI, '"w" mode erases an existing file.', true),
    S(FI, 'Name two kinds of errors and how to deal with each.', 4, [['syntax'], ['correct|fix|editor|before.*run|colon|indent'], ['runtime|exception|logic'], ['try|except|test|debug|handle']], ['A first error type', 'How to deal with it', 'A second type', 'How to deal with it'], 'Syntax errors are fixed in the editor before the program can run. Runtime exceptions are handled with try and except.'),

    Q(SC, 'Which file tells crawlers what not to visit?', ['sitemap.xml', 'robots.txt', 'index.html', '.env'], 1, 'robots.txt.'),
    Q(SC, 'Which library parses HTML?', ['Beautiful Soup', 'math', 'datetime', 'random'], 0, 'bs4.'),
    Q(SC, 'Which tool drives a real browser?', ['Selenium', 'pandas', 'csv', 'lxml'], 0, 'Selenium.'),
    Q(SC, 'pandas stores a table in a…', ['DataFrame', 'DataSet cube', 'tuple', 'cursor'], 0, 'DataFrame.'),
    Q(SC, 'Which HTTP method normally only retrieves data?', ['GET', 'POST', 'DELETE', 'PATCH'], 0, 'GET.'),
    Q(SC, 'In regex, + means…', ['zero or more', 'one or more', 'exactly one', 'addition'], 1, 'One or more.'),
    Q(SC, 'Grouping customers with no labels is…', ['classification', 'clustering', 'regression', 'reinforcement'], 1, 'Unsupervised.'),
    T(SC, 'It is always legal to scrape any personal data visible on a website.', false),
    S(SC, 'Give two legal or ethical considerations when web scraping.', 2, [['robots|terms|permission|rate|overload|server'], ['popia|personal|privacy|copyright|consent']], ['Respect terms / robots / load', 'Respect privacy / copyright'], 'Respect the terms of use and robots.txt without overloading the server, and respect privacy laws such as POPIA and copyright.'),
  ],

  tasks: [
    { id: 'py-t1', type: 'trace', marks: 8, title: 'Trace the Python', brief: '<p>Fill in <code>i</code>-by-<code>i</code> values of <code>a</code> and <code>b</code>.</p>', code: 'a, b = 0, 1\nfor i in range(1, 6):\n    a, b = b, a + b', cols: ['i', 'a', 'b'], rows: [[null, '1', '1'], [null, '1', '2'], [null, '2', '3'], [null, '3', '5'], [null, '5', '8']], given: [['1'], ['2'], ['3'], ['4'], ['5']] },
    { id: 'py-t2', type: 'debug', marks: 9, title: 'Debug the grade program', brief: '<p>Should read a mark and print PASS for 50 or more. Find the <b>3 errors</b>.</p>', lines: ['def check(mark):', '    if mark > 50:', '        return "PASS"', '    else', '        return "FAIL"', '', 'mark = input("Mark: ")', 'print(check(mark))'], errors: [{ line: 2, type: 'Logic error', fix: ['>=|greater than or equal|includ'], explain: '50 itself must pass.' }, { line: 4, type: 'Syntax error', fix: ['colon|:'], explain: 'else needs a colon.' }, { line: 7, type: 'Runtime error', fix: ['int|float|convert|cast'], explain: 'input gives a string.' }] },
    { id: 'py-t3', type: 'short', marks: 10, title: 'Write a Python program', q: '<p>Write a program that reads <code>marks.csv</code> (lines of <code>name,mark</code>), skips bad lines using exception handling, and prints the <b>average</b> and the <b>name of the top student</b>. Use a function with a docstring.</p>', pts: [['def\\s+\\w+'], ['"""|\'\'\''], ['open\\s*\\('], ['for\\s+\\w+'], ['split|csv'], ['try'], ['except'], ['int\\(|float\\('], ['sum|total|\\+='], ['max|>']], pt: ['A function', 'A docstring', 'Opens the file', 'Loops over lines', 'Splits the line', 'try', 'except', 'Converts to a number', 'Totals for the average', 'Finds the top'], model: 'def report(path):\n    """Print average and top student."""\n    total, count, best, top = 0, 0, -1, ""\n    with open(path) as f:\n        for line in f:\n            try:\n                name, mark = line.strip().split(",")\n                mark = int(mark)\n            except ValueError:\n                continue\n            total += mark\n            count += 1\n            if mark > best:\n                best, top = mark, name\n    print(total / count, top)' },
    { id: 'py-t4', type: 'trace', marks: 6, title: 'Collections trace', brief: '<p>What does each line print?</p>', code: 'd = {"a": 2, "b": 5}\nd["c"] = d["a"] + d["b"]\nprint(len(d))\nprint(max(d.values()))\nprint("".join(sorted(d, reverse=True)))', cols: ['print', 'output'], rows: [[null, '3'], [null, '7'], [null, 'cba']], given: [['1st'], ['2nd'], ['3rd']] },
    { id: 'py-t5', type: 'short', marks: 8, title: 'Plan a scraper', q: '<p>You must collect <b>product names and prices</b> from several pages of a shop for market research. Describe your procedure, the tools, how you store the data and the legal checks.</p>', pts: [['api'], ['robots|terms|permission'], ['requests|selenium|scrapy'], ['beautiful ?soup|parse|selector|lxml|css'], ['loop|pages|pagination|next'], ['csv|database|pandas'], ['popia|copyright|personal|rate|delay']], pt: ['Look for an API', 'Check robots / terms', 'Fetching tool', 'Parse with selectors', 'Loop over pages', 'Store the data', 'Legal / rate considerations'], model: 'First look for an API, check the terms and robots.txt. Use requests (or Selenium for JavaScript), parse with Beautiful Soup selectors, loop through the pages with a delay, save to CSV with pandas, and avoid personal data to comply with POPIA.' },
  ],
};
