n = 21
steps = 0
plot(n, steps)
while n >= 3:
    n -= 3
    steps += 1
if n == 0:
    checkmate()
else:
    stalemate()
