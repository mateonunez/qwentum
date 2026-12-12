"""Small English transfer panel with independently computed answer keys."""

from fractions import Fraction
from itertools import combinations, pairwise, product
from math import comb
from random import Random

from efficiency import LETTERS, OPEN, TEMPLATE, tok


def tasks():
    math = [
        (
            "How many 5-bit binary strings contain exactly two ones, with no adjacent ones?",
            sum(
                sum(x) == 2 and not any(a * b for a, b in pairwise(x))
                for x in product(range(2), repeat=5)
            ),
            [4, 8, 10],
        ),
        (
            "Find the smallest positive integer congruent to 2 modulo 7 and 4 modulo 9.",
            next(i for i in range(1, 64) if i % 7 == 2 and i % 9 == 4),
            [16, 30, 44],
        ),
        (
            "A box contains 5 green and 4 red balls. Draw 3 without replacement. What is the probability of exactly 2 green?",
            Fraction(comb(5, 2) * 4, comb(9, 3)),
            ["5/21", "10/27", "4/9"],
        ),
        (
            "How many integers from 1 through 200 inclusive are divisible by 4 or 6 but not both?",
            sum((i % 4 == 0) ^ (i % 6 == 0) for i in range(1, 201)),
            [50, 67, 83],
        ),
        (
            "Two distinct integers are chosen uniformly as an unordered pair from 1 through 8 inclusive. What is the probability their sum is divisible by 3?",
            Fraction(sum((a + b) % 3 == 0 for a, b in combinations(range(1, 9), 2)), 28),
            ["1/3", "9/28", "11/28"],
        ),
        (
            "How many paths from (0,0) to (5,4) using only unit steps right and up avoid the point (2,2)?",
            comb(9, 4) - comb(4, 2) * comb(5, 2),
            [60, 70, 126],
        ),
        (
            "For integer x between -5 and 8 inclusive, what is the minimum of 3x^2 - 11x + 7?",
            min(3 * x * x - 11 * x + 7 for x in range(-5, 9)),
            [-4, -2, 0],
        ),
        ("What is the remainder when 3^47 + 5^23 is divided by 17?", (3**47 + 5**23) % 17, [1, 7, 13]),
    ]
    fs = [lambda i=i: i * i for i in range(4)]
    a = [[1]] * 3
    a[1].append(2)
    b = [1, 2, 3, 4]
    b[1:3] = b[::2]
    items = iter(range(6))
    next(items)
    d = dict.fromkeys("abc", [])  # noqa: RUF024 - the exercise relies on aliasing
    d["a"].append(7)
    code = [
        ("print(sum(range(2, 20, 3)[1::2]))", sum(range(2, 20, 3)[1::2]), [27, 30, 57]),
        ("a = [[1]] * 3\na[1].append(2)\nprint(sum(map(len, a)))", sum(map(len, a)), [3, 4, 5]),
        (
            "print(sum(i*j for i in range(4) for j in range(i)))",
            sum(i * j for i in range(4) for j in range(i)),
            [8, 14, 25],
        ),
        (
            "fs = [lambda i=i: i*i for i in range(4)]\nprint(sum(f() for f in fs))",
            sum(f() for f in fs),
            [6, 9, 36],
        ),
        ("b = [1,2,3,4]\nb[1:3] = b[::2]\nprint(sum(b))", sum(b), [7, 10, 12]),
        (
            "items = iter(range(6))\nidx = next(items)\nprint(sum(x*y for x,y in zip(items,items)))",
            sum(x * y for x, y in zip(items, items)),
            [15, 20, 26],
        ),
        (
            "d = dict.fromkeys('abc', [])\nd['a'].append(7)\nprint(sum(map(sum, d.values())))",
            sum(map(sum, d.values())),
            [0, 7, 14],
        ),
        (
            "print(len({(i*i) % 13 for i in range(13)}))",
            len({(i * i) % 13 for i in range(13)}),
            [6, 8, 13],
        ),
    ]
    return math + [
        ("What does this Python 3 program print?\n" + src, answer, options)
        for src, answer, options in code
    ]


def transfer():
    rng = Random(74110)
    template = TEMPLATE.replace("set to off.", "set to high.").removesuffix("</think>")
    prompts, keys = [], []
    for i, (query, answer, options) in enumerate(tasks()):
        if i % 4 == 0:
            positions = list(range(4))
            rng.shuffle(positions)
        key = positions.pop()
        rng.shuffle(options)
        options.insert(key, answer)
        assert len(set(map(str, options))) == 4, query
        choices = "\n".join(f"{letter}) {o}" for letter, o in zip(LETTERS, options))
        prompt = tok.encode(template.format(query + "\n" + choices + "\nReply with the letter only.")).ids
        assert prompt[-1] == OPEN
        prompts.append(prompt)
        keys.append(key)
    assert len(set(map(tuple, prompts))) == 16
    return prompts, keys
