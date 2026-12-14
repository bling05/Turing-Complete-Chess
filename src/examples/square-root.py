n = 200
low = 0
high = n
plot(low, high)
while low + 1 < high:
    mid = (low + high) // 2
    if mid * mid <= n:
        low = mid
    else:
        high = mid
