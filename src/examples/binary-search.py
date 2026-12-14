# Guess a secret number from 0 to 255 by halving the range each round.
secret = 173
low = 0
high = 256
plot(low, high)
step = 128
while step > 0:
    if low + step <= secret:
        low += step
    else:
        high = low + step
    step = step // 2
