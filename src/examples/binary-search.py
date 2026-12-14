# Binary search: find a number in a sorted list by halving the range each round.
a = [3, 8, 12, 17, 23, 31, 38, 44, 50, 57, 63, 71, 76, 84, 90, 97]
target = 71
low = 0
high = len(a) - 1
mid = 0
plot(low, high)
while low < high:
    mid = (low + high) // 2
    if a[mid] < target:
        low = mid + 1
    else:
        high = mid
