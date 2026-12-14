x = 64
y = 0
plot(x, y)
steps = 0
below = 0
while not (below and y >= 0):
    x -= (y + 4) // 8
    y += (x + 4) // 8
    steps += 1
    if y < 0:
        below = 1
