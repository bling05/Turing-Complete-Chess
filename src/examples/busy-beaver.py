# The 3-state busy beaver: of all Turing machines with 3 states, it writes
# the most ones before it stops. It runs 14 steps and leaves 6 ones.
# The tape is two numbers split at the head. right holds the head's cell
# (its last binary digit) and everything to its right. left holds the rest.
left = 0
right = 0
plot(left, right)
state = 1
steps = 0
while state != 0:
    bit = right % 2
    if state == 1:
        right += 1 - bit
        go = 1
        if bit == 0:
            state = 2
        else:
            state = 0
    elif state == 2:
        go = 1
        if bit == 0:
            state = 3
    else:
        right += 1 - bit
        go = -1
        if bit == 1:
            state = 1
    if go == 1:
        left = 2 * left + right % 2
        right = right // 2
    else:
        right = 2 * right + left % 2
        left = left // 2
    steps += 1
ones = 0
while left > 0:
    ones += left % 2
    left = left // 2
while right > 0:
    ones += right % 2
    right = right // 2
