# The 3-state busy beaver: of all Turing machines with 3 states, it writes
# the most ones before it stops. It runs 14 steps and leaves 6 ones.
tape = [0] * 13
head = 6
steps = 0
plot(head, steps)
state = 1
while state != 0:
    bit = tape[head]
    if state == 1:
        tape[head] = 1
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
        tape[head] = 1
        go = -1
        if bit == 1:
            state = 1
    head += go
    steps += 1
ones = 0
for i in range(len(tape)):
    ones += tape[i]
