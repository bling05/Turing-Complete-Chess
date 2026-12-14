# The dragon curve: fold a strip of paper in half 9 times, then unfold it.
# The step number n is kept in binary as bits b0 to b8. Each step adds 1 to it,
# and turns left or right by the bit just above n's lowest 1.
x = 0
y = 0
plot(x, y)
dx = 1
dy = 0
b0 = 0
b1 = 0
b2 = 0
b3 = 0
b4 = 0
b5 = 0
b6 = 0
b7 = 0
b8 = 0
more = 1
while more == 1:
    x += 2 * dx
    y += 2 * dy
    turn = 0
    if b0 == 0:
        b0 = 1
        turn = b1
    elif b1 == 0:
        b0 = 0
        b1 = 1
        turn = b2
    elif b2 == 0:
        b0 = 0
        b1 = 0
        b2 = 1
        turn = b3
    elif b3 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 1
        turn = b4
    elif b4 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 0
        b4 = 1
        turn = b5
    elif b5 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 0
        b4 = 0
        b5 = 1
        turn = b6
    elif b6 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 0
        b4 = 0
        b5 = 0
        b6 = 1
        turn = b7
    elif b7 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 0
        b4 = 0
        b5 = 0
        b6 = 0
        b7 = 1
        turn = b8
    elif b8 == 0:
        b0 = 0
        b1 = 0
        b2 = 0
        b3 = 0
        b4 = 0
        b5 = 0
        b6 = 0
        b7 = 0
        b8 = 1
    else:
        more = 0
    t = dx
    if turn == 0:
        dx = -dy
        dy = t
    else:
        dx = dy
        dy = -t
