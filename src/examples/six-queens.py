# Six queens on a 6 x 6 board, one per column, a to f.
# Each variable is the rank of the queen in that file.
done = 0
a = 0
while a < 6 and done == 0:
    a += 1
    b = 0
    while b < 6 and done == 0:
        b += 1
        if b != a and b - a != 1 and a - b != 1:
            c = 0
            while c < 6 and done == 0:
                c += 1
                if c != a and c != b and c - a != 2 and a - c != 2 and c - b != 1 and b - c != 1:
                    d = 0
                    while d < 6 and done == 0:
                        d += 1
                        if d != a and d != b and d != c and d - a != 3 and a - d != 3 and d - b != 2 and b - d != 2 and d - c != 1 and c - d != 1:
                            e = 0
                            while e < 6 and done == 0:
                                e += 1
                                if e != a and e != b and e != c and e != d and e - a != 4 and a - e != 4 and e - b != 3 and b - e != 3 and e - c != 2 and c - e != 2 and e - d != 1 and d - e != 1:
                                    f = 0
                                    while f < 6 and done == 0:
                                        f += 1
                                        if f != a and f != b and f != c and f != d and f != e and f - a != 5 and a - f != 5 and f - b != 4 and b - f != 4 and f - c != 3 and c - f != 3 and f - d != 2 and d - f != 2 and f - e != 1 and e - f != 1:
                                            done = 1
