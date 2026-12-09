import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
async function launch(page:Page) {
  await page.getByRole('button',{name:'Next',exact:false}).click();
  await page.getByRole('button',{name:'Next',exact:false}).click();
  await page.getByRole('button',{name:'Launch expedition'}).click();
  await page.getByRole('button',{name:'Skip',exact:true}).click();
}

test('creates a captain through past decisions and launches without buying upgrades',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('button',{name:'New expedition'}).click();
  await expect(page.getByRole('button',{name:/^(Mira Volkov|Ren Sato|Amara Okafor|Ilya Petrov)/})).toHaveCount(4);
  await page.getByRole('button',{name:'Create a captain'}).click();
  await page.getByRole('button',{name:'Random first name'}).click();
  await expect(page.getByRole('textbox',{name:'First name'})).not.toHaveValue('Mira');
  await page.getByRole('textbox',{name:'First name'}).fill('Mara');
  await page.getByRole('button',{name:/^Held the ship through a crisis/}).click();
  await expect(page.getByText('Hardline',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Next'}).click();
  await page.getByRole('button',{name:/^Pathfinder/}).click();
  await expect(page.getByRole('img',{name:'Blueprint for Pathfinder'})).toBeVisible();
  await page.getByRole('button',{name:'Random expedition seed'}).click();
  await expect(page.getByRole('textbox',{name:'Expedition seed',exact:true})).toHaveValue(/^EXO-/);
  await page.getByLabel('Expedition scenario').selectOption('exodus');
  await page.getByRole('button',{name:'Next'}).click();
  await expect(page.getByText('Total aboard')).toBeVisible();
  await expect(page.getByText('250',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/^Add /})).toHaveCount(0);
  await page.getByRole('button',{name:'Launch expedition'}).click();
  await expect(page.getByRole('heading',{name:'Command center'})).toBeVisible();
  const gauges=page.getByLabel('Vessel gauges');
  await expect(gauges.locator('[data-gauge]')).toHaveCount(3);
  await expect(gauges.locator('[data-gauge=energy]')).toContainText('91.0%');
  await expect(gauges.locator('[data-gauge=food]')).toContainText('68.0%');
  await expect(page.getByRole('navigation',{name:'Ship departments'}).getByRole('button',{name:'Communications'})).toHaveCount(0);
  await page.getByRole('button',{name:'Quick save'}).click();
  await expect(page.getByRole('status')).toContainText('Saved locally');
  await page.reload();
  await page.getByRole('button',{name:'Continue expedition'}).click();
  await expect(page.locator('.mission-copy')).toContainText('Mara');
  await expect(page.locator('.mission-copy')).toContainText('Prison escape');
  expect(errors).toEqual([]);
});

test('a story decision stops monthly time and the selected branch resumes it',async({page})=>{
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('button',{name:'New expedition'}).click();
  await launch(page);
  const run=page.getByRole('button',{name:'Month per second'});
  await expect(page.getByLabel('Time controls').getByRole('button')).toHaveCount(2);
  await run.click();
  await page.clock.fastForward(1100);
  const first=page.getByRole('heading',{name:'Earth reserves the final word',level:2});
  await expect(first).toBeVisible();
  await expect(run).toBeDisabled();
  await page.locator('body').click({position:{x:1,y:1}});
  await page.keyboard.press('Space');
  await page.clock.fastForward(12000);
  await expect(first).toBeVisible();
  await page.getByRole('button',{name:/Let the settlement write its own charter/}).click();
  await expect(run).toHaveAttribute('aria-pressed','true');
  await page.clock.fastForward(1100);
  await expect(page.getByRole('heading',{name:'Who can sign for the colony',level:2})).toBeVisible();
});

test('runs the catastrophe branch as a rescue with a different population outcome',async({page})=>{
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('button',{name:'New expedition'}).click();
  await page.getByRole('button',{name:'Next'}).click();
  await page.getByLabel('Expedition scenario').selectOption('archive');
  await page.getByRole('button',{name:'Next'}).click();
  await page.getByRole('button',{name:'Launch expedition'}).click();
  await page.getByRole('button',{name:'Skip',exact:true}).click();
  await page.getByRole('button',{name:'Month per second'}).click();
  await page.clock.fastForward(1100);
  await expect(page.getByRole('heading',{name:'An ark without a world',level:2})).toBeVisible();
  await page.getByRole('button',{name:/Take Meridian’s people aboard/}).click();
  await page.clock.fastForward(1100);
  await expect(page.getByRole('heading',{name:'Passengers from the second ark',level:2})).toBeVisible();
  await expect(page.getByRole('button',{name:/Make citizenship a landing condition/})).toBeVisible();
});

test('layout stays within a mobile viewport in Russian',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'Новая экспедиция'}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button',{name:'Далее'}).click();
  await page.getByRole('button',{name:'Далее'}).click();
  await page.getByRole('button',{name:'Запустить экспедицию'}).click();
  await expect(page.getByRole('heading',{name:'Командный центр'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
