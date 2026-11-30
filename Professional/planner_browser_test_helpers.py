"""Drive the current real customer branching controls; no state injection."""
def choose_card(page, value):
    if value in ('one', 'multiple'):
        page.locator(f'button[data-gift="{value}"]').click()
        assert page.locator(f'input[name=giftType][value="{value}"]').is_checked()
    else:
        page.locator(f'label.option-card:has(input[value="{value}"])').click()
        assert page.locator(f'input[name=strategy][value="{value}"]').is_checked()


def review_schedule(page, *, payment=True, **kwargs):
    if page.locator('[data-panel=allocation]').is_visible():
        # Preserve an explicitly supplied manual/suggested strategy.
        if not page.locator('input[name=strategy]:checked').count():
            page.locator('#choose-equal').click()
        page.locator('#plan-next').click(**kwargs)
    elif page.locator('[data-panel=schedule]').is_visible():
        page.locator('#review').click(**kwargs)
    else:
        page.locator('#plan-next').click(**kwargs)
    if payment and page.locator('#schedule-review').is_visible():
        page.locator('#schedule-next').click(**kwargs)


def prepare_plan(page, *, btc='0.00100002', count='5', date='2030-01-02',
                 period='yearly', manual=None, one=False):
    if page.locator('#plan-ready').is_visible():
        page.locator('#ready-back').click()
    if page.locator('#schedule-review').is_visible():
        page.locator('#edit').click()
    if page.locator('[data-panel=welcome]').is_visible():
        page.locator('#plan-next').click()
    for _ in range(6):
        if page.locator('[data-panel=amount]').is_visible():
            break
        page.locator('#plan-back').click()
    assert page.locator('[data-panel=amount]').is_visible()
    page.locator('#unit-btc').click()
    page.locator('#btc').fill(btc)
    page.locator('#plan-next').click()
    if not page.locator('[data-panel=type]').is_visible():
        return False
    choose_card(page, 'one' if one else 'multiple')
    page.locator('#plan-next').click()
    if not page.locator('[data-panel=schedule]').is_visible():
        return False
    if not one:
        page.locator('#count').fill(count)
        page.locator(f'[name="period-choice"][value="{period}"]').check()
    page.locator('#start').fill(date)
    if not one:
        page.locator('#plan-next').click()
        if not page.locator('[data-panel=allocation]').is_visible():
            return False
        if manual is not None:
            page.locator('#choose-variable').click()
            page.locator('#plan-next').click()
            choose_card(page, 'manual')
            page.locator('#plan-next').click()
            page.locator('#manual').fill(manual)
    return True
