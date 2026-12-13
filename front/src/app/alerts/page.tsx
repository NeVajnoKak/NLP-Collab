import Console from '../../components/Console';
export default async function AlertsPage({searchParams}:{searchParams:Promise<{model?:string|string[]}>}){
 const {model}=await searchParams;
 return <Console initialAlerts initialModel={model==='category'||model==='four'||model==='baseline'?model:'expanded'}/>;
}
