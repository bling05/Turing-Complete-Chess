# The dragon curve: fold a strip of paper in half again and again, then unfold it.
# Turn n is left or right depending on n with its factors of 2 taken out.
x = 0
y = 0
plot(x, y)
dx = 1
dy = 0
n = 0
while n < 256:
    x += 2 * dx
    y += 2 * dy
    n += 1
    k = n
    while k % 2 == 0:
        k = k // 2
    t = dx
    if k % 4 == 1:
        dx = -dy
        dy = t
    else:
        dx = dy
        dy = -t
