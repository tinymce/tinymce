import{j as e}from"./iframe-63A9rSvO.js";import{B as s}from"./Button-oYnapD5W.js";import"./preload-helper-PPVm8Dsz.js";import"./Bem-Di9wHyqM.js";import"./Optional-BWFNun16.js";import"./Strings-DDcixcpB.js";import"./Obj-eC01Mw29.js";const{fn:i}=__STORYBOOK_MODULE_TEST__,x={title:"components/Button",component:s,parameters:{layout:"centered"},tags:["autodocs"],args:{onClick:i()}},d=r=>e.jsxs("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",boxSizing:"border-box",gap:"8px"},children:[e.jsx(s,{...r}),e.jsx(s,{...r,active:!0,children:"Active prop true"}),e.jsx(s,{...r,id:"hover",children:"Hover"}),e.jsx(s,{...r,id:"active",children:"Css active state"}),e.jsx(s,{...r,id:"focus",children:"Focused"}),e.jsx(s,{...r,disabled:!0,children:"Disabled"})]}),n={args:{children:"Primary"},parameters:{pseudo:{hover:["#hover"],active:["#active"],focus:["#focus"]}},render:d},a={args:{children:"Secondary",variant:"secondary"},parameters:{pseudo:{hover:["#hover"],active:["#active"],focus:["#focus"]}},render:d},o={args:{children:"Outlined",variant:"outlined"},parameters:{pseudo:{hover:["#hover"],active:["#active"],focus:["#focus"]}},render:d},t={args:{children:"Naked",variant:"naked"},parameters:{pseudo:{hover:["#hover"],active:["#active"],focus:["#focus"]}},render:d},c={args:{children:"Focusable when disabled",disabled:!0,focusableWhenDisabled:!0},parameters:{pseudo:{focus:["#focus"]}},render:r=>e.jsxs("div",{style:{display:"flex",gap:"8px"},children:[e.jsx(s,{...r}),e.jsx(s,{...r,id:"focus",children:"Focused"})]})},b=["Primary","Secondary","Outlined","Naked","FocusableWhenDisabled"];n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Primary'
  },
  parameters: {
    pseudo: {
      hover: ['#hover'],
      active: ['#active'],
      focus: ['#focus']
    }
  },
  render
}`,...n.parameters?.docs?.source}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Secondary',
    variant: 'secondary'
  },
  parameters: {
    pseudo: {
      hover: ['#hover'],
      active: ['#active'],
      focus: ['#focus']
    }
  },
  render
}`,...a.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Outlined',
    variant: 'outlined'
  },
  parameters: {
    pseudo: {
      hover: ['#hover'],
      active: ['#active'],
      focus: ['#focus']
    }
  },
  render
}`,...o.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Naked',
    variant: 'naked'
  },
  parameters: {
    pseudo: {
      hover: ['#hover'],
      active: ['#active'],
      focus: ['#focus']
    }
  },
  render
}`,...t.parameters?.docs?.source}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Focusable when disabled',
    disabled: true,
    focusableWhenDisabled: true
  },
  parameters: {
    pseudo: {
      focus: ['#focus']
    }
  },
  render: (args: ButtonProps): JSX.Element => <div style={{
    display: 'flex',
    gap: '8px'
  }}>
      <Button {...args} />
      <Button {...args} id='focus'>Focused</Button>
    </div>
}`,...c.parameters?.docs?.source}}};export{c as FocusableWhenDisabled,t as Naked,o as Outlined,n as Primary,a as Secondary,b as __namedExportsOrder,x as default};
