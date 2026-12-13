a = 84
b = 30
plot(a, b)
while a != b:
    if a > b:
        a -= b
    else:
        b -= a
