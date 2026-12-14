r = 20
inside = 0
x = 0
y = 0
plot(x, y)
while y < r:
    x = 0
    room = r * r - y * y - y
    while room > 0:
        inside += 1
        room -= 2 * x + 2
        x += 1
    y += 1
